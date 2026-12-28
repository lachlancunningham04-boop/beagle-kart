// The towns that are always ready: Nelson Bay, and one for each of the other bots. They come with
// the server, so a quick race never waits for a town to be built. Each is
// a town the maker built, zipped, in apps/server/featured.

import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { BOTS, botId } from "@beagle/kart";
import type { CourseFile, FeaturedTown } from "@beagle/protocol";
import type { Towns } from "./towns";

export interface Featured extends FeaturedTown {
  course: CourseFile;
  from: string; // the bot's kart id
}

export async function feature(usual: CourseFile, towns: Towns, folder: string): Promise<Featured[]> {
  const all: Featured[] = [];
  for (const bot of BOTS) {
    const home = { dog: bot.name, from: botId(bot) };
    if (bot === BOTS[0]) {
      all.push({ ...home, key: null, name: usual.name, course: usual });
      continue;
    }
    const path = join(folder, `${bot.name.toLowerCase()}.json.gz`);
    if (!existsSync(path)) continue;
    try {
      const { key, course } = await towns.stock(await readFile(path));
      all.push({ ...home, key, name: course.name, course });
    } catch (error) {
      console.error(`${bot.name}'s town won't load:`, error); // the rest will do
    }
  }
  return all;
}
