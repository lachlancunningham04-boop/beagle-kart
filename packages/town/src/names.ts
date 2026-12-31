// What the shops are called. Every name is made up: nobody real gets a sign without asking.
// The kind of shop is the real one, so the bakery is where the bakery is.

import type { Dice } from "./geo";
import type { TownFile, Trade } from "./types";

const [RED, TEAL, BLUE, ORANGE, PINK, PURPLE, NAVY, GREEN, GOLD] = ["#f4483f", "#19b8ac", "#3aa0f2", "#ff8b2b", "#f56ba0", "#8b6cf0", "#27408c", "#1f9a5b", "#e8a200"] as const;

/** For each kind of shop, what its front looks like and some signs it could have. */
const KINDS: Array<[kinds: RegExp, sells: Trade | null, signs: Array<[text: string, board: string]>]> = [
  [/^(bakery|pastry)$/, "bread", [["BAKERY", ORANGE], ["HOT PIES", RED]]],
  [/^(butcher)$/, "meat", [["BONES & CO", RED], ["SNAGS", RED]]],
  [/^(cafe|coffee|tea)$/, "coffee", [["THE GOOD BOY", TEAL], ["PUPPUCCINO", ORANGE], ["LONG BLACK LAB", NAVY]]],
  [/^(restaurant)$/, "dinner", [["DINNER BOWL", PURPLE], ["TABLE SCRAPS", GREEN], ["SECOND HELPINGS", RED]]],
  [/^(fast_food)$/, "chips", [["FISH & CHIPS", BLUE], ["BURGERS", RED], ["DIM SIMS", ORANGE]]],
  [/^(ice_cream|confectionery|chocolate)$/, "sweets", [["ICE CREAM", PINK], ["LOLLY SHOP", PURPLE]]],
  [/^(pub|bar|hotel)$/, "pub", [["THE OLD KENNEL", GREEN], ["THE WAGGING TAIL", NAVY], ["THE THREE BEAGLES", RED], ["THE WET NOSE", TEAL]]],
  [/^(alcohol|wine|beverages)$/, "bottles", [["BOTTLE-O", NAVY]]],
  [/^(mall)$/, null, [["BEAGLE PLAZA", RED], ["WAGTAIL CENTRE", TEAL], ["FOUR PAWS FAIR", PURPLE], ["THE BIG FETCH", ORANGE]]],
  [/^(cinema|theatre)$/, null, [["THE PICTURES", RED], ["THE REGAL BEAGLE", PURPLE]]],
  [/^(tower)$/, null, [["HOTEL ZOOMIES", TEAL], ["THE GRAND KENNEL", NAVY], ["SIT & STAY", RED], ["TIDES INN", BLUE], ["PARADISE PAWS", PINK]]],
  [/^(parking)$/, null, [["BARK PARK", BLUE], ["PARK & RIDE HOME", GREEN]]],
  [/^(supermarket|department_store|wholesale)$/, null, [["BIG BOWL MARKET", RED], ["FOUR SQUARE MEALS", GREEN], ["FETCH & SAVE", BLUE]]],
  [/^(convenience|general|kiosk|deli|greengrocer|dairy)$/, "corner", [["MILK BAR", RED], ["CORNER STORE", BLUE]]],
  [/^(seafood|fishing)$/, "fish", [["BAIT & TACKLE", TEAL], ["FRESH PRAWNS", BLUE]]],
  [/^(chemist|pharmacy|medical_supply|optician)$/, "chemist", [["CHEMIST", GREEN]]],
  [/^(hairdresser|beauty|cosmetics|massage|tattoo)$/, "hair", [["SHORT BACK & SIDES", PINK], ["DOG WASH", BLUE]]],
  [/^(charity|second_hand|antiques)$/, "secondhand", [["OP SHOP", PURPLE], ["GOOD FINDS", GOLD]]],
  [/^(books|stationery|newsagent|library)$/, "books", [["BOOKS", GREEN], ["PAPERS", NAVY]]],
  [/^(music|musical_instrument|video)$/, "records", [["RECORDS", NAVY]]],
  [/^(toys|games|gift|art|jewelry|craft|museum|gallery)$/, "toys", [["TOYS", RED], ["BITS & BOBS", GOLD], ["TREASURES", PURPLE]]],
  [/^(clothes|shoes|fashion|boutique|bag|fabric)$/, "clothes", [["COLLARS", PINK], ["FANCY PANTS", BLUE], ["FOUR SHOES", TEAL]]],
  [/^(hardware|doityourself|trade|paint|agrarian|farm|garden_centre)$/, "hardware", [["NUTS & BOLTS", ORANGE], ["FEED & SEED", GREEN]]],
  [/^(sports|outdoor|surf|bicycle|dive_centre)$/, "sports", [["SURF HIRE", BLUE], ["TENNIS BALLS", GREEN]]],
  [/^(furniture|bed|kitchen|electronics|appliance|computer|carpet|houseware|interior_decoration)$/, "home", [["DOG BEDS DIRECT", PURPLE], ["SOFA SO GOOD BOY", ORANGE], ["TEN FOOT TELLIES", BLUE]]],
  [/^(fuel)$/, "cars", [["SERVO", RED]]],
  [/^(car|car_repair|car_parts|tyres|motorcycle)$/, "cars", [["TYRES", NAVY], ["SMASH REPAIRS", ORANGE], ["USED KARTS", RED]]],
  [/^(works)$/, null, [["SQUEAKY TOY WORKS", RED], ["BISCUIT FACTORY", ORANGE], ["KENNEL TIMBER", GREEN], ["BONE DRY STORAGE", BLUE], ["LEAD & COLLAR CO", NAVY], ["TENNIS BALL MILL", TEAL]]],
  [/^(workshop)$/, "cars", [["CHEW & SONS", ORANGE], ["FIXED BY FRIDAY", TEAL]]],
  [/^(office|company|government|insurance|lawyer|accountant)$/, "office", [["BARK & BARK", NAVY], ["TAIL END LEGAL", PURPLE], ["GOOD BOY GROUP", TEAL]]],
  [/^(station)$/, null, [["STATION", NAVY]]],
  [/^(veterinary|pet|pet_grooming)$/, "pets", [["VET", TEAL], ["PETS", ORANGE]]],
  [/^(bank|post_office|travel_agency|estate_agent)$/, "post", [["POST", RED], ["BONE BANK", GOLD]]],
  [/^(florist)$/, "flowers", [["FLOWERS", PINK]]],
];
/** For anywhere that nobody has said what it sells. */
const PLAIN = ["MILK BAR", "HOT PIES", "OP SHOP", "RECORDS", "BOOKS", "TOYS", "DOG WASH", "GOOD FINDS", "TREASURES", "CORNER STORE", "COLLARS", "BITS & BOBS"];

/** What's chalked on the board out the front. Dogs run the place, so some of it is for them. */
const SPECIALS: Partial<Record<Trade, string[]>> = {
  bread: ["HOT PIES", "SAUSAGE ROLLS", "LAMINGTONS", "VANILLA SLICE", "FINGER BUNS"],
  meat: ["SNAGS", "CHOPS", "MARROW BONES"],
  coffee: ["FLAT WHITE", "PUPPUCCINO", "SMASHED AVO", "BABYCCINO", "BIG BREKKIE"],
  dinner: ["SOUP OF THE DAY", "BYO BOWL", "SPAG BOL", "GOOD DOGS EAT FREE"],
  chips: ["CHIKO ROLLS", "DIM SIMS", "PINEAPPLE FRITTERS", "MINIMUM CHIPS", "BURGER WITH THE LOT"],
  sweets: ["DOUBLE SCOOP", "CHOC TOPS", "MIXED LOLLIES", "ICY POLES"],
  pub: ["CHOOK RAFFLE", "PARMY NIGHT", "TRIVIA TUESDAY", "COUNTER LUNCH", "DOGS WELCOME"],
  bottles: ["COLD ONES", "BAGS OF ICE"],
  corner: ["COLD DRINKS", "MIXED LOLLIES", "BREAD AND MILK", "BAGS OF ICE"],
  fish: ["FRESH PRAWNS", "LIVE WORMS", "BUG TAILS"],
  secondhand: ["EVERYTHING $2", "ONE OWNER", "MIND THE DOG"],
  books: ["READ TO YOUR DOG", "HALF PRICE"],
  hardware: ["SNAG SIZZLE SAT", "GAS BOTTLES", "CHOOK FEED"],
  sports: ["BOARD WAX", "WETSUITS", "BOARDS BY THE HOUR"],
  hair: ["WALK INS", "MULLETS", "FRINGE BENEFITS"],
  flowers: ["SORRY FLOWERS", "FRESH TODAY"],
  pets: ["FREE PATS", "PUPPY SCHOOL"],
};
/** The same thing has another name over the border. The first that fits, going from the state down. */
const SAID: Array<[where: string, words: Partial<Record<Trade, string[]>>]> = [
  ["queensland", { chips: ["POTATO SCALLOPS"], meat: ["LUNCHEON"], sports: ["TOGS"], pub: ["COLD POTS"] }],
  ["new-south-wales", { chips: ["POTATO SCALLOPS"], meat: ["DEVON"], sports: ["COSSIES"], pub: ["COLD SCHOONERS"] }],
  ["victoria", { chips: ["POTATO CAKES"], meat: ["STRASBURG"], sports: ["BATHERS"], pub: ["COLD POTS"] }],
  ["tasmania", { chips: ["POTATO CAKES"], meat: ["BELGIUM"], sports: ["BATHERS"], fish: ["SCALLOP PIES"] }],
  ["south-australia", { chips: ["POTATO FRITTERS"], meat: ["FRITZ"], sports: ["BATHERS"], bread: ["KITCHENER BUNS"] }],
];
/** For anywhere that says none of that. */
const ABROAD: Partial<Record<Trade, string[]>> = {
  bread: ["HOT PIES", "BUNS"], meat: ["BONES", "SAUSAGES"], chips: ["HOT CHIPS", "FISH", "BURGERS"], pub: ["DOGS WELCOME", "QUIZ NIGHT", "COLD ONES"],
  corner: ["COLD DRINKS", "SWEETS", "BREAD AND MILK"], fish: ["FRESH FISH", "LIVE WORMS"], hardware: ["NAILS BY THE POUND", "ROPE"], sports: ["TENNIS BALLS", "BIKE HIRE"],
};
export const SLATE = "#34443f";
const LINES = 3; // to a board

/** Hands out signs, going round everything on offer before giving anybody the same one. */
export class Names {
  readonly list: TownFile["names"] = [];
  private readonly used = new Map<string, number>();

  /** `path` is which part of the world it is, see regions.ts. */
  constructor(private readonly dice: Dice, private readonly path: string[] = []) {}

  /** Which sign a shop gets. */
  sign(sells = ""): number {
    const all = KINDS.flatMap(([, , signs]) => signs);
    const fits = KINDS.find(([kinds]) => kinds.test(sells))?.[2] ?? all.filter(([text]) => PLAIN.includes(text));
    const least = Math.min(...fits.map(([text]) => this.used.get(text) ?? 0));
    const [text, board] = this.dice.pick(fits.filter(([t]) => (this.used.get(t) ?? 0) === least));
    this.used.set(text, least + 1);
    const trade = KINDS.find(([, , signs]) => signs.some(([t]) => t === text))?.[1];
    return this.row(text, board, trade ?? undefined);
  }

  private row(text: string, board: string, sells?: Trade): number {
    const at = this.list.findIndex((n) => n.text === text && n.board === board);
    if (at >= 0) return at;
    const row = this.list.push({ text, board, ...(sells && { sells }) }) - 1;
    const specials = sells && this.specials(sells, text);
    if (specials?.length) this.list[row]!.chalk = specials.map((line) => this.row(line, SLATE));
    return row;
  }

  /** What they call it round here goes at the top. Going by the sign, so the same one always has the same board. */
  private specials(sells: Trade, text: string): string[] {
    const local = SAID.find(([where]) => this.path.includes(where))?.[1][sells] ?? [];
    const from = (this.path.includes("australia") ? SPECIALS : { ...SPECIALS, ...ABROAD })[sells] ?? [];
    const rest = from.filter((line) => line !== text);
    const start = text.length % Math.max(1, rest.length);
    return [...local, ...rest.slice(start), ...rest.slice(0, start)].slice(0, LINES);
  }
}
