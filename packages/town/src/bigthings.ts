// A big silly thing for every town. Most places have nothing anybody would drive to see, so they
// get what a lot of Australian towns got: a prawn, a potato or a sheep the size of a house.
// Which one comes from what the area is known for, and the town's own spot on the map decides
// the rest, so it's always the same one there and the next town along has something else.

import { clamp, holds, inside, round } from "./geo";
import type { Site } from "./site";
import type { Facts, Point } from "./types";

/** A model with numbers after it: its look, what it stands on, what it's wearing and how many metres high. */
export interface Figure {
  model: string;
  look: number;
  base: number;
  hat: number;
  high: number;
}

export function figure(what: string): Figure | null {
  const [, model, look, base, hat, high] = /^([a-z]+)(\d)(\d)(\d)(\d{1,4})$/.exec(what) ?? [];
  return model ? { model, look: +look!, base: +base!, hat: +hat!, high: +high! } : null;
}
export const nameOf = ({ model, look, base, hat, high }: Figure) => `${model}${look}${base}${hat}${clamp(Math.round(high), 1, 9999)}`;

const WORDS: Record<string, string> = {
  icecream: "Ice Cream", cricketbat: "Cricket Bat", tennisball: "Tennis Ball", beachball: "Beach Ball", minecart: "Mine Cart", cane: "Sugar Cane", cod: "Murray Cod", devil: "Tassie Devil",
  termite: "Termite Mound", pie: "Meat Pie", grapes: "Bunch of Grapes",
};
/** What the locals would call it: "The Big Prawn". */
export const titleOf = ({ model }: Figure) => `The Big ${WORDS[model] ?? model[0]!.toUpperCase() + model.slice(1)}`;

export const LOOKS = 10;
/** 0 is only a slab. The rest are a drum, bricks, a timber deck, rocks, a grassy knob, a dog bowl, a striped tin, a flower bed and tyres. */
export const BASES = 10;
/** 0 is none. The rest are a bush hat, a party hat, a crown, a beanie, a propeller, a flag, a beagle, a chef's hat and a bow. */
export const HATS = 10;

type Area = [name: string, lat: number, lon: number, km: number, coast: string, inland?: string];

// What each area grows, catches, wins at or jokes about. The smallest circle a town is in has the
// say, and the first list is for by the sea. A name can only be a model in the client's bigthings.
export const AREAS: Area[] = [
  // Queensland
  ["Cape York", -13, 143, 420, "crocodile fish turtle crab cassowary coconut frog butterfly mango", "crocodile bull termite frog butterfly nugget emu fish"],
  ["the Daintree", -16.3, 145.4, 55, "cassowary crocodile butterfly seahorse mango turtle frog coconut fish cane umbrella", "cassowary butterfly cane frog mango crocodile parrot icecream platypus"],
  ["Cairns", -16.95, 145.76, 32, "marlin crocodile turtle seahorse parrot coconut mango cassowary fish pelican umbrella thong", "cane cassowary butterfly mango frog parrot crocodile banana icecream"],
  ["the Tablelands", -17.3, 145.55, 48, "cow coffee", "cow coffee peanut avocado potato cheese corn platypus strawberry mango parrot teapot"],
  ["the Cassowary Coast", -17.75, 146, 45, "cassowary banana crocodile umbrella crab prawn frog butterfly cane coconut", "banana cassowary umbrella cane gumboot frog crocodile butterfly mango"],
  ["Townsville", -19.25, 146.7, 75, "crab fish mango anchor turtle parrot umbrella thong stingray icecream football", "cane mango crocodile bull fish football pumpkin parrot"],
  ["the Burdekin", -19.8, 147.6, 60, "mango fish crab tomato marlin prawn turtle", "cane mango tomato pumpkin watermelon corn fish"],
  ["the Whitsundays", -20.4, 148.6, 55, "boat turtle whale marlin seahorse coconut umbrella mango parrot sunglasses", "cane mango tomato platypus frog bull watermelon"],
  ["Mackay", -21.2, 149, 80, "frog prawn turtle crab boat fish cane umbrella mango", "cane platypus frog minecart bull mango butterfly"],
  ["the Capricorn Coast", -23.3, 150.5, 85, "pineapple crab fish turtle bull boat mango umbrella", "bull hat fish mango crocodile horse pineapple boot"],
  ["Gladstone", -23.9, 151.2, 60, "crab prawn boat turtle anchor fish minecart pelican", "crab bull minecart orange mango horse"],
  ["Bundaberg", -24.9, 152.2, 60, "turtle strawberry barrel prawn scallop cane pineapple tomato", "cane barrel macadamia potato strawberry tomato watermelon avocado"],
  ["the Fraser Coast", -25.4, 152.7, 65, "whale dolphin crab pelican pineapple boat fish umbrella", "pineapple umbrella cane macadamia horse frog peanut"],
  ["the Burnett", -25.9, 151.7, 90, "orange", "orange peanut pumpkin grapes watermelon cheese bull nugget sheep"],
  ["the Sunshine Coast", -26.6, 153, 50, "surfboard pineapple turtle wave thong macadamia pelican umbrella icecream dolphin sunglasses seahorse", "pineapple ginger macadamia strawberry koala avocado kangaroo cow parrot cheese butterfly"],
  ["Moreton Bay", -27.2, 153.05, 24, "pelican crab dolphin fish thong icecream prawn oyster umbrella letterbox", "strawberry pineapple koala lamington gnome mango cricketbat letterbox"],
  ["Brisbane", -27.5, 153.02, 28, "pelican prawn crab anchor thong icecream mango fish", "ibis lamington mango icecream coffee cricketbat pineapple thong flamingo gnome snag parrot football koala beachball letterbox doughnut"],
  ["the Gold Coast", -28.02, 153.38, 34, "surfboard flamingo sunglasses thong icecream beachball dolphin umbrella parrot wave starfish seahorse", "koala flamingo parrot doughnut pineapple icecream sunglasses kangaroo football gnome teapot"],
  ["the Scenic Rim", -28, 152.75, 32, "carrot", "carrot cow parrot horse pumpkin corn cheese koala teapot"],
  ["the Darling Downs", -27.6, 151.6, 95, "sunflower", "sunflower wheat cow cotton pumpkin teapot rose corn horse carrot egg"],
  ["the Granite Belt", -28.7, 151.95, 40, "apple", "apple grapes strawberry barrel nugget cheese gnome beanie pear"],
  ["the Maranoa", -26.6, 148.8, 230, "bull", "bull sheep cotton watermelon emu hat wheat barrel horse boot"],
  ["outback Queensland", -22.5, 143.8, 520, "dinosaur", "dinosaur emu bull sheep hat boot kangaroo nugget termite horse parrot"],
  // New South Wales
  ["the Northern Rivers", -28.75, 153.4, 48, "prawn surfboard dolphin whale pelican wave coffee thong seahorse", "avocado macadamia cow koala coffee banana platypus cheese frog pumpkin"],
  ["the Clarence", -29.55, 153.1, 50, "prawn pelican fish dolphin surfboard boat", "rose bull cane fish mango platypus frog"],
  ["the Coffs Coast", -30.3, 153.05, 42, "banana dolphin raspberry whale surfboard prawn starfish umbrella", "banana raspberry avocado koala cow frog teapot"],
  ["the Macleay and Hastings", -31.2, 152.85, 55, "koala oyster pelican whale crab surfboard thong lobster", "koala cow cheese guitar horse platypus frog"],
  ["the Great Lakes", -32.1, 152.45, 50, "oyster pelican dolphin prawn fish wave seahorse umbrella", "cow koala bull pumpkin kangaroo oyster"],
  ["Port Stephens", -32.72, 152.08, 25, "dolphin koala oyster whale lobster pelican crab camel", "koala kangaroo horse chicken pumpkin"],
  ["Newcastle", -32.93, 151.7, 26, "anchor pelican surfboard minecart whale prawn beachball thong", "minecart football icecream pelican teapot gnome doughnut letterbox"],
  ["the Hunter", -32.55, 151.1, 65, "grapes", "grapes horse minecart cheese barrel cow hat pumpkin kangaroo"],
  ["the Central Coast", -33.35, 151.4, 26, "pelican oyster whale surfboard thong prawn umbrella crab", "orange pelican frog koala teapot letterbox chicken icecream"],
  ["the northern beaches", -33.7, 151.28, 14, "surfboard whale thong seahorse icecream wave pelican coffee penguin sunglasses", "parrot coffee koala cricketbat letterbox gnome teapot"],
  ["Sydney", -33.89, 151.2, 14, "icecream surfboard oyster penguin whale thong crab beachball anchor sunglasses", "ibis coffee icecream parrot pie teapot doughnut football cricketbat thong gnome lamington letterbox"],
  ["western Sydney", -33.83, 150.95, 26, "pelican", "snag cricketbat ibis football pie gnome lamington doughnut teapot strawberry letterbox parrot orange chicken tennisball"],
  ["the Shire", -34.05, 151.1, 16, "surfboard oyster pelican whale thong wave crab seal", "parrot koala football gnome letterbox pie snag"],
  ["the Hawkesbury", -33.55, 150.75, 26, "oyster", "orange pumpkin horse corn mushroom strawberry egg cow teapot"],
  ["the Blue Mountains", -33.7, 150.38, 30, "teapot", "teapot parrot kangaroo mushroom apple gnome beanie wombat rose"],
  ["the Central West", -33.2, 148.9, 110, "sheep", "sheep cherry grapes nugget apple wheat horse cow pumpkin wombat bushranger"],
  ["New England", -30.6, 151.5, 85, "sheep", "sheep guitar potato beanie apple bull nugget trout teapot"],
  ["the north west plains", -30.4, 149.6, 140, "cotton", "cotton wheat sunflower emu guitar sheep bull watermelon hat"],
  ["the far west", -31.6, 143.5, 330, "emu", "emu sheep nugget boot hat kangaroo minecart parrot fish"],
  ["the Riverina", -34.8, 146.2, 125, "orange", "orange grapes cod emu sheep wheat cherry prune football pumpkin"],
  ["the Murray", -35.6, 144.2, 125, "cod", "cod orange grapes pelican tomato boat cow sheep avocado"],
  ["Canberra", -35.3, 149.1, 26, "kangaroo", "kangaroo mushroom parrot coffee sheep bee teapot rose trout"],
  ["the Snowies", -36.3, 148.6, 62, "trout", "trout horse wombat beanie sheep hat platypus"],
  ["the southern tablelands", -34.8, 149.4, 62, "sheep", "sheep potato horse beanie cherry nugget wombat"],
  ["the southern highlands", -34.5, 150.45, 24, "rose", "rose potato teapot cow pie pear horse grapes wombat"],
  ["the Illawarra", -34.5, 150.87, 26, "surfboard whale minecart lobster thong pelican crab wave", "minecart cow parrot football snag gnome"],
  ["the Shoalhaven", -35.1, 150.55, 48, "oyster whale kangaroo dolphin seal pelican thong penguin", "cow cheese kangaroo oyster horse grapes"],
  ["the far south coast", -36.5, 149.95, 78, "oyster whale lobster pelican scallop seal tuna", "cheese cow kangaroo oyster nugget bee"],
  // Victoria
  ["Gippsland", -38, 146.6, 120, "pelican prawn lobster penguin wombat seal fish", "cow cheese worm wombat potato gumboot strawberry trout"],
  ["Phillip Island and the Prom", -38.6, 145.7, 45, "penguin seal lobster koala wombat whale", "worm cow cheese wombat koala"],
  ["the Mornington Peninsula", -38.35, 145.02, 26, "seahorse dolphin pelican strawberry icecream scallop umbrella", "strawberry grapes apple mushroom cheese horse"],
  ["Melbourne", -37.83, 145, 17, "penguin icecream coffee surfboard pelican umbrella pie", "coffee football doughnut magpie tennisball cricketbat pie teapot gnome cheese icecream letterbox"],
  ["outer Melbourne", -37.83, 145.02, 46, "pelican seahorse doughnut boat", "football pie snag magpie doughnut gnome cricketbat letterbox strawberry chicken parrot mushroom"],
  ["the Yarra Valley", -37.75, 145.6, 34, "grapes", "grapes strawberry cherry platypus trout apple parrot gumboot raspberry"],
  ["Geelong and the Surf Coast", -38.25, 144.35, 42, "surfboard wave thong anchor penguin scallop pelican", "football sheep pie anchor teapot olive cricketbat"],
  ["the south west coast", -38.4, 142.6, 95, "whale lobster penguin seal horse tuna", "potato cow sheep cheese horse wombat"],
  ["the Goldfields", -37.1, 144.1, 62, "nugget", "nugget sheep pumpkin minecart potato gumboot teapot magpie olive barrel"],
  ["the Wimmera and Mallee", -36.2, 142.3, 125, "koala", "wheat koala sheep parrot emu olive orange magpie hat"],
  ["the Goulburn Valley", -36.4, 145.4, 52, "pear", "pear tomato apple cow cherry olive cod peach"],
  ["the high country", -36.7, 146.7, 72, "bushranger", "bushranger trout grapes apple bee horse cherry snag pumpkin beanie"],
  // Tasmania
  ["the north west of Tasmania", -41, 145.6, 78, "penguin lobster scallop octopus rose whale", "potato rose cow devil cheese wombat platypus"],
  ["Launceston", -41.35, 147.1, 58, "penguin seahorse seal scallop", "apple grapes devil beanie rose platypus strawberry teapot"],
  ["the east coast of Tasmania", -41.9, 148.2, 48, "lobster scallop devil whale oyster wombat", "devil wombat sheep grapes"],
  ["the west of Tasmania", -42.1, 145.4, 58, "lobster devil boat", "devil nugget minecart gumboot platypus trout"],
  ["Hobart", -42.9, 147.35, 55, "scallop oyster devil seal boat apple penguin tuna", "apple devil raspberry cherry beanie barrel sheep platypus pie"],
  ["the midlands", -42.2, 147.3, 48, "sheep", "sheep trout devil beanie teapot wombat"],
];

/** Everywhere else, by its weather. */
export const ELSEWHERE: Record<string, string> = {
  coast: "fish crab surfboard turtle whale icecream umbrella dolphin starfish anchor",
  bush: "sheep kangaroo pumpkin parrot horse teapot apple gnome",
  outback: "emu boot hat nugget bull kangaroo termite camel",
  desert: "camel boot hat nugget horse watermelon doughnut dinosaur",
  tropics: "coconut parrot mango butterfly frog turtle banana umbrella crocodile",
  sunny: "olive orange grapes tomato cheese horse fish umbrella",
  green: "apple cow cheese teapot gnome pumpkin mushroom sheep horse chicken",
  snow: "beanie trout horse cheese mushroom teapot gnome",
};

/** Towns with one thing nobody would argue about. The middle of town is where it counts from. */
export const OWN: Array<[name: string, lat: number, lon: number, model: string]> = [
  ["Cooktown", -15.473, 145.253, "boat"], ["Mossman", -16.461, 145.373, "cane"], ["Port Douglas", -16.485, 145.464, "marlin"],
  ["Mareeba", -16.993, 145.422, "coffee"], ["Tolga", -17.223, 145.479, "peanut"], ["Atherton", -17.267, 145.477, "avocado"],
  ["Malanda", -17.353, 145.596, "cow"], ["Mission Beach", -17.867, 146.107, "cassowary"], ["Wongaling Beach", -17.899, 146.092, "cassowary"],
  ["Tully", -17.934, 145.923, "gumboot"], ["Innisfail", -17.524, 146.031, "banana"], ["Cardwell", -18.268, 146.030, "crab"],
  ["Ingham", -18.648, 146.160, "cane"], ["Bowen", -20.012, 148.246, "mango"], ["Airlie Beach", -20.269, 148.718, "boat"],
  ["Sarina", -21.419, 149.218, "frog"], ["Yeppoon", -23.135, 150.744, "pineapple"], ["Rockhampton", -23.378, 150.513, "bull"],
  ["Biloela", -24.400, 150.514, "orange"], ["Bundaberg", -24.865, 152.352, "barrel"], ["Gayndah", -25.625, 151.608, "orange"],
  ["Kingaroy", -26.541, 151.839, "peanut"], ["Gympie", -26.190, 152.660, "pineapple"], ["Hervey Bay", -25.299, 152.854, "whale"],
  ["Noosaville", -26.398, 153.062, "pelican"], ["Yandina", -26.561, 152.958, "ginger"], ["Buderim", -26.686, 153.051, "ginger"],
  ["Nambour", -26.626, 152.960, "pineapple"], ["Woombye", -26.661, 152.964, "pineapple"], ["Laidley", -27.631, 152.394, "pumpkin"],
  ["Gatton", -27.562, 152.279, "potato"], ["Toowoomba", -27.561, 151.953, "rose"], ["Stanthorpe", -28.656, 151.934, "apple"],
  ["Goondiwindi", -28.547, 150.307, "cotton"], ["Winton", -22.385, 143.036, "dinosaur"], ["Hughenden", -20.842, 144.200, "dinosaur"],
  ["Longreach", -23.438, 144.259, "hat"], ["Blackall", -24.423, 145.465, "sheep"], ["Kalbar", -27.939, 152.624, "carrot"],
  ["Charters Towers", -20.071, 146.271, "nugget"], ["Mount Isa", -20.729, 139.493, "minecart"], ["Ballina", -28.866, 153.566, "prawn"],
  ["Byron Bay", -28.648, 153.618, "surfboard"], ["Mullumbimby", -28.548, 153.501, "macadamia"], ["Murwillumbah", -28.327, 153.397, "cane"],
  ["Coffs Harbour", -30.296, 153.114, "banana"], ["Grafton", -29.691, 152.933, "rose"], ["Taree", -31.913, 152.461, "oyster"],
  ["Wauchope", -31.456, 152.735, "bull"], ["Port Macquarie", -31.430, 152.910, "koala"], ["Nelson Bay", -32.722, 152.144, "dolphin"],
  ["Tea Gardens", -32.662, 152.156, "pelican"], ["Tamworth", -31.090, 150.929, "guitar"], ["Gunnedah", -30.977, 150.251, "koala"],
  ["Guyra", -30.218, 151.671, "potato"], ["Narrabri", -30.330, 149.781, "cotton"], ["Moree", -29.462, 149.841, "cotton"],
  ["Scone", -32.050, 150.868, "horse"], ["Pokolbin", -32.779, 151.298, "grapes"], ["Robertson", -34.590, 150.593, "potato"],
  ["Goulburn", -34.752, 149.720, "sheep"], ["Bowral", -34.482, 150.418, "cricketbat"], ["Batlow", -35.523, 148.145, "apple"],
  ["Young", -34.313, 148.296, "cherry"], ["Griffith", -34.287, 146.055, "orange"], ["Barellan", -34.287, 146.574, "tennisball"],
  ["Orange", -33.282, 149.097, "apple"], ["Mudgee", -32.598, 149.589, "grapes"], ["Adaminaby", -35.996, 148.775, "trout"],
  ["Jindabyne", -36.417, 148.620, "trout"], ["Cooma", -36.236, 149.126, "horse"], ["Bega", -36.674, 149.842, "cheese"],
  ["Bodalla", -36.091, 150.049, "cheese"], ["Eden", -37.064, 149.904, "whale"], ["Merimbula", -36.888, 149.910, "oyster"],
  ["Batemans Bay", -35.707, 150.178, "oyster"], ["Berry", -34.775, 150.698, "doughnut"], ["Broken Hill", -31.965, 141.451, "minecart"],
  ["Deniliquin", -35.529, 144.963, "hat"], ["Lightning Ridge", -29.429, 147.978, "emu"], ["Parkes", -33.137, 148.175, "guitar"],
  ["Tathra", -36.728, 149.985, "lobster"], ["Tumut", -35.302, 148.223, "trout"], ["Tocumwal", -35.811, 145.565, "cod"],
  ["Forster", -32.182, 152.513, "dolphin"], ["Cowes", -38.450, 145.239, "penguin"], ["Ballarat", -37.562, 143.861, "nugget"],
  ["Bendigo", -36.759, 144.283, "nugget"], ["Glenrowan", -36.462, 146.226, "bushranger"], ["Shepparton", -36.383, 145.399, "cow"],
  ["Swan Hill", -35.339, 143.559, "cod"], ["Lakes Entrance", -37.878, 147.994, "octopus"], ["Korumburra", -38.432, 145.824, "worm"],
  ["Torquay", -38.327, 144.313, "surfboard"], ["Warrnambool", -38.383, 142.481, "whale"], ["Portland", -38.346, 141.604, "whale"],
  ["Beechworth", -36.359, 146.687, "bee"], ["Echuca", -36.128, 144.752, "boat"], ["Maldon", -36.996, 144.069, "nugget"],
  ["Castlemaine", -37.066, 144.220, "nugget"], ["Thorpdale", -38.288, 146.176, "potato"], ["Queenscliff", -38.267, 144.661, "seahorse"],
  ["Nhill", -36.333, 141.649, "koala"], ["Mansfield", -37.052, 146.088, "horse"], ["Red Hill", -38.368, 145.021, "cherry"],
  ["Penguin", -41.115, 146.072, "penguin"], ["Latrobe", -41.235, 146.410, "platypus"], ["Mole Creek", -41.557, 146.408, "devil"],
  ["Huonville", -43.030, 147.049, "apple"], ["Spreyton", -41.222, 146.347, "apple"], ["Bicheno", -41.875, 148.304, "penguin"],
  ["St Helens", -41.324, 148.249, "tuna"], ["Scottsdale", -41.160, 147.515, "potato"], ["Ross", -42.030, 147.493, "sheep"],
  ["Cradle Mountain", -41.592, 145.934, "wombat"], ["Triabunna", -42.504, 147.914, "scallop"], ["Bridport", -41.002, 147.393, "scallop"],
  ["Dover", -43.314, 147.017, "seal"], ["Wynyard", -40.988, 145.728, "rose"], ["Smithton", -40.842, 145.128, "octopus"],
  ["Deloraine", -41.525, 146.660, "teapot"], ["Cygnet", -43.161, 147.076, "cherry"], ["Strahan", -42.153, 145.328, "boat"],
  ["Warwick", -28.214, 152.034, "horse"], ["Bribie Island", -27.08, 153.16, "pelican"], ["Cobram", -35.92, 145.65, "peach"],
  ["Mildura", -34.187, 142.159, "orange"],
];

const KM = 111.2;
const TOWN = 2.5; // kilometres from the middle that still count as that town
const PATCH = 1.1; // about how far apart the suburbs are where they're closest together

const apart = ([lat, lon]: Facts["where"], y: number, x: number) => Math.hypot(lat - y, (lon - x) * Math.cos((lat * Math.PI) / 180)) * KM;

/** The one thing everybody would pick for this town, if there is one. */
export function obvious(where: Facts["where"]): string | null {
  const own = OWN.map(([, y, x, model]) => ({ model, off: apart(where, y, x) })).sort((a, b) => a.off - b.off)[0]!;
  return own.off < TOWN ? own.model : null;
}

/** What the country round here is known for. */
export function knownFor(where: Facts["where"], sea: boolean, environment: string): string[] {
  const own = obvious(where);
  if (own) return [own];
  const near = AREAS.filter(([, y, x, km]) => apart(where, y, x) < km).sort((a, b) => a[3] - b[3])[0];
  const list = near ? (sea || !near[5] ? near[4] : near[5]) : (ELSEWHERE[environment] ?? ELSEWHERE.bush!);
  return list.split(" ");
}

/** A number for a spot on the map that has nothing to do with the number next door. */
function scramble(...parts: number[]): number {
  let h = 2166136261;
  for (const v of parts) {
    h = Math.imul(h ^ v, 16777619);
    h ^= h >>> 13;
  }
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}

/** How close the same shape gets to itself, in patches, stepping n along the list for each one north. */
const spread = (n: number, length: number) =>
  Math.min(...[0, 1, 2, 3, 4].flatMap((r) => [-4, -3, -2, -1, 0, 1, 2, 3, 4].filter((c) => (r || c) && (((r * n + c) % length) + length) % length === 0).map((c) => Math.hypot(r, c))), 9);

/** The one big thing that belongs to this spot, whichever lap gets raced there. */
export function bigThing(where: Facts["where"], sea: boolean, environment: string, high = 11): Figure {
  const [lat, lon] = where;
  const list = knownFor(where, sea, environment);
  // Going a bit under halfway round the list for every step north keeps the same shape well away from itself.
  const [row, column] = [Math.floor((lat * KM) / PATCH), Math.floor((lon * KM * 0.83) / PATCH)];
  const skip = [2, 3, 4, 5].map((n) => ({ n, best: spread(n, list.length) })).sort((a, b) => b.best - a.best)[0]!.n;
  const roll = scramble(Math.round(lat * 1e4), Math.round(lon * 1e4));
  return {
    model: list[(((row * skip + column) % list.length) + list.length) % list.length]!,
    look: roll % LOOKS,
    base: 1 + (Math.floor(roll / 10) % (BASES - 1)),
    hat: Math.floor(roll / 90) % HATS,
    high,
  };
}

const LONG = 0.95; // of its height, the same as SPREAD says for all of them
const WIDE = 0.8;
const AHEAD = [30, 150] as const; // metres past the start line it can be

/**
 * Somewhere to stand it: ahead of the start line and as close to straight ahead as there is, so
 * it's the first thing anyone sees. Nothing real gets knocked down for it but the odd shed.
 */
export function placeBigThing(site: Site, taken: Point[][]): { put: [what: string, x: number, y: number, up: number, turn: number]; shapes: Point[][] } | null {
  const { facts, sea, environment, seaward, water } = site.survey;
  const { road, start } = site;
  const from = road.at(start);
  const crowded = facts.outlines.map(({ shape }) => ({ shape, xs: shape.map((p) => p[0]), ys: shape.map((p) => p[1]) }))
    .map(({ shape, xs, ys }) => ({ shape, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const }));
  const stood = (high: number, [near, far]: readonly [number, number]) => {
    const what = nameOf(bigThing(facts.where, sea, environment, high));
    const r = Math.hypot(LONG, WIDE) * high * 0.5;
    let best: { marks: number; x: number; y: number } | null = null;
    for (let d = near; d <= Math.min(far, road.length - 20); d += 5) {
      const s = start + d;
      if (!road.course.closed && s > road.length - 10) break;
      if (site.spanned(s, 14)) continue;
      for (const side of [1, -1] as const) for (const out of [1.6, 4, 7, 11, 16]) {
        const { x, y } = site.beside(s, side, out + r);
        if (!holds(site.box, x, y, -r - 4) || site.gap(x, y).gap < r + 1.4) continue;
        const rim = Array.from({ length: 8 }, (_, k): Point => [x + r * Math.cos((k * Math.PI) / 4), y + r * Math.sin((k * Math.PI) / 4)]);
        if ([...rim, [x, y] as Point].some(([a, b]) => water.at(a, b) || (sea && seaward(a, b) > -2) || site.lines.near(a, b, 2) || taken.some((t) => inside(a, b, t)))) continue;
        let homes = 0;
        for (const { shape, box: [w, so, e, n] } of crowded) {
          if (e < x - r || w > x + r || n < y - r || so > y + r) continue;
          if (rim.some(([a, b]) => inside(a, b, shape)) || shape.some(([a, b]) => Math.hypot(a - x, b - y) < r)) homes += (e - w) * (n - so) > 260 ? 100 : 1;
        }
        if (homes >= 100) continue;
        const away = Math.hypot(x - from.x, y - from.y);
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(y - from.y, x - from.x) - from.heading), Math.cos(Math.atan2(y - from.y, x - from.x) - from.heading)));
        const flat = Math.max(...rim.map(([a, b]) => site.ground(a, b))) - Math.min(...rim.map(([a, b]) => site.ground(a, b)));
        const marks = 10 - off * 9 - Math.abs(away - 62) / 14 - homes * 1.2 - out * 0.12 - flat * 0.8;
        if (!best || marks > best.marks) best = { marks, x, y };
      }
    }
    return best && { what, r, high, ...best };
  };
  // A smaller one can go where a big one can't, and further round is better than not at all.
  const tall = site.survey.facts.outlines.some((o) => o.height > 30 || o.floors > 9) ? 14 : 12;
  const got = stood(tall, AHEAD) ?? stood(9, AHEAD) ?? stood(7, [20, 1e4]);
  if (!got) return null;
  const { what, x, y, high } = got;
  // Its front is to the right of the way it faces. It looks back at the start line.
  const turn = Math.atan2(from.y - y, from.x - x) + Math.PI / 2;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const shape = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]): Point => {
    const [a, b] = [(i * LONG * high) / 2, (j * WIDE * high) / 2];
    return [x + a * c - b * s, y + a * s + b * c];
  });
  return { put: [what, round(x, 2), round(y, 2), round(site.ground(x, y), 2), round(Math.atan2(s, c), 4)], shapes: [shape] };
}
