import { localTerrain } from "./elevation";
// The heavy half of the map maker, off to the side so the page never freezes.

import type { CourseFile } from "@beagle/protocol";
import { modelOf, type Model } from "./modelof";
import { gather, planTown, survey, type Decode, type Found, type Sort, type Survey, type TownFile } from "@beagle/town";

/** `best` wants the best lap's town and nothing else. */
export type Ask = { job: number; found: Found; best?: boolean } | { job: number; lap: number };
export type Answer = { job: number } & (
  | { step: string }
  | { model: Model }
  | { laps: Array<{ course: CourseFile; marks: number; passes: string[]; along: string[]; sort: Sort }> }
  | { town: TownFile; lap: number }
  | { sorry: string }
);

const port = self as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage(answer: Answer): void };

let known: { job: number; survey: Survey } | null = null;

port.onmessage = async ({ data }) => {
  const { job } = data;
  const step = (text: string) => port.postMessage({ job, step: text });
  try {
    if ("found" in data) {
      const facts = await localTerrain(await gather(data.found, decode, step), step);
      if (data.best) {
        const all = survey(facts, idOf(data.found));
        if (all.laps[0]) port.postMessage({ job, lap: 0, town: planTown(all, all.laps[0]) });
        else port.postMessage({ job, sorry: `There isn't a kilometre of road in ${data.found.name} to race on. Try somewhere a bit bigger.` });
        return;
      }
      port.postMessage({ job, model: modelOf(facts) });
      step("Trying every way round the block");
      known = { job, survey: survey(facts, idOf(data.found)) };
      port.postMessage({ job, laps: known.survey.laps.map(({ course, marks, passes, along, sort }) => ({ course, marks, passes, along, sort })) });
    } else if (known?.job === job) {
      const lap = known.survey.laps[data.lap];
      if (!lap) return;
      step("Putting the town up");
      port.postMessage({ job, lap: data.lap, town: planTown(known.survey, lap) });
    }
  } catch (error) {
    console.error(error);
    port.postMessage({ job, sorry: "Couldn't get the map for there. The free map servers get busy, so give it a minute and try again." });
  }
};

/** The same place always gets the same id, and two towns with one name don't share it. Squares are drawn by hand, so they're finer. */
function idOf({ name, where, side }: Found): string {
  const slug = name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const spot = where.map((v) => v.toFixed(side ? 4 : 2).replace("-", "m").replace(".", "_"));
  return [slug, ...spot, side ? String(Math.round(side)) : ""].filter(Boolean).join("-");
}

const decode: Decode = async (file) => {
  const picture = await createImageBitmap(new Blob([file]), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const g = new OffscreenCanvas(picture.width, picture.height).getContext("2d", { willReadFrequently: true })!;
  g.drawImage(picture, 0, 0);
  return { size: picture.width, rgba: g.getImageData(0, 0, picture.width, picture.height).data };
};
