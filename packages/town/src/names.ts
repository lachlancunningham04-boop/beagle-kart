// What the shops are called. Every name is made up: nobody real gets a sign without asking.
// The kind of shop is the real one, so the bakery is where the bakery is.

import type { Dice } from "./geo";

const [RED, TEAL, BLUE, ORANGE, PINK, PURPLE, NAVY, GREEN, GOLD] = ["#f4483f", "#19b8ac", "#3aa0f2", "#ff8b2b", "#f56ba0", "#8b6cf0", "#27408c", "#1f9a5b", "#e8a200"] as const;

/** For each kind of shop, some signs it could have. */
const KINDS: Array<[kinds: RegExp, signs: Array<[text: string, board: string]>]> = [
  [/^(bakery|pastry)$/, [["BAKERY", ORANGE], ["HOT PIES", RED]]],
  [/^(butcher)$/, [["BONES & CO", RED], ["SNAGS", RED]]],
  [/^(cafe|coffee|tea)$/, [["THE GOOD BOY", TEAL], ["PUPPUCCINO", ORANGE], ["LONG BLACK LAB", NAVY]]],
  [/^(restaurant)$/, [["DINNER BOWL", PURPLE], ["TABLE SCRAPS", GREEN], ["SECOND HELPINGS", RED]]],
  [/^(fast_food)$/, [["FISH & CHIPS", BLUE], ["BURGERS", RED], ["DIM SIMS", ORANGE]]],
  [/^(ice_cream|confectionery|chocolate)$/, [["ICE CREAM", PINK], ["LOLLY SHOP", PURPLE]]],
  [/^(pub|bar|hotel)$/, [["THE OLD KENNEL", GREEN], ["THE WAGGING TAIL", NAVY], ["THE THREE BEAGLES", RED], ["THE WET NOSE", TEAL]]],
  [/^(alcohol|wine|beverages)$/, [["BOTTLE-O", NAVY]]],
  [/^(mall)$/, [["BEAGLE PLAZA", RED], ["WAGTAIL CENTRE", TEAL], ["FOUR PAWS FAIR", PURPLE], ["THE BIG FETCH", ORANGE]]],
  [/^(cinema|theatre)$/, [["THE PICTURES", RED], ["THE REGAL BEAGLE", PURPLE]]],
  [/^(tower)$/, [["HOTEL ZOOMIES", TEAL], ["THE GRAND KENNEL", NAVY], ["SIT & STAY", RED], ["TIDES INN", BLUE], ["PARADISE PAWS", PINK]]],
  [/^(parking)$/, [["BARK PARK", BLUE], ["PARK & RIDE HOME", GREEN]]],
  [/^(supermarket|department_store|wholesale)$/, [["BIG BOWL MARKET", RED], ["FOUR SQUARE MEALS", GREEN], ["FETCH & SAVE", BLUE]]],
  [/^(convenience|general|kiosk|deli|greengrocer|dairy)$/, [["MILK BAR", RED], ["CORNER STORE", BLUE]]],
  [/^(seafood|fishing)$/, [["BAIT & TACKLE", TEAL], ["FRESH PRAWNS", BLUE]]],
  [/^(chemist|pharmacy|medical_supply|optician)$/, [["CHEMIST", GREEN]]],
  [/^(hairdresser|beauty|cosmetics|massage|tattoo)$/, [["SHORT BACK & SIDES", PINK], ["DOG WASH", BLUE]]],
  [/^(charity|second_hand|antiques)$/, [["OP SHOP", PURPLE], ["GOOD FINDS", GOLD]]],
  [/^(books|stationery|newsagent|library)$/, [["BOOKS", GREEN], ["PAPERS", NAVY]]],
  [/^(music|musical_instrument|video)$/, [["RECORDS", NAVY]]],
  [/^(toys|games|gift|art|jewelry|craft|museum|gallery)$/, [["TOYS", RED], ["BITS & BOBS", GOLD], ["TREASURES", PURPLE]]],
  [/^(clothes|shoes|fashion|boutique|bag|fabric)$/, [["COLLARS", PINK], ["FANCY PANTS", BLUE], ["FOUR SHOES", TEAL]]],
  [/^(hardware|doityourself|trade|paint|agrarian|farm|garden_centre)$/, [["NUTS & BOLTS", ORANGE], ["FEED & SEED", GREEN]]],
  [/^(sports|outdoor|surf|bicycle|dive_centre)$/, [["SURF HIRE", BLUE], ["TENNIS BALLS", GREEN]]],
  [/^(furniture|bed|kitchen|electronics|appliance|computer|carpet|houseware|interior_decoration)$/, [["DOG BEDS DIRECT", PURPLE], ["SOFA SO GOOD BOY", ORANGE], ["TEN FOOT TELLIES", BLUE]]],
  [/^(fuel)$/, [["SERVO", RED]]],
  [/^(car|car_repair|car_parts|tyres|motorcycle)$/, [["TYRES", NAVY], ["SMASH REPAIRS", ORANGE], ["USED KARTS", RED]]],
  [/^(works)$/, [["SQUEAKY TOY WORKS", RED], ["BISCUIT FACTORY", ORANGE], ["KENNEL TIMBER", GREEN], ["BONE DRY STORAGE", BLUE], ["LEAD & COLLAR CO", NAVY], ["TENNIS BALL MILL", TEAL]]],
  [/^(workshop)$/, [["CHEW & SONS", ORANGE], ["FIXED BY FRIDAY", TEAL]]],
  [/^(office|company|government|insurance|lawyer|accountant)$/, [["BARK & BARK", NAVY], ["TAIL END LEGAL", PURPLE], ["GOOD BOY GROUP", TEAL]]],
  [/^(station)$/, [["STATION", NAVY]]],
  [/^(veterinary|pet|pet_grooming)$/, [["VET", TEAL], ["PETS", ORANGE]]],
  [/^(bank|post_office|travel_agency|estate_agent)$/, [["POST", RED], ["BONE BANK", GOLD]]],
  [/^(florist)$/, [["FLOWERS", PINK]]],
];
/** For anywhere that nobody has said what it sells. */
const PLAIN = ["MILK BAR", "HOT PIES", "OP SHOP", "RECORDS", "BOOKS", "TOYS", "DOG WASH", "GOOD FINDS", "TREASURES", "CORNER STORE", "COLLARS", "BITS & BOBS"];

/** Hands out signs, going round everything on offer before giving anybody the same one. */
export class Names {
  readonly list: Array<{ text: string; board: string }> = [];
  private readonly used = new Map<string, number>();

  constructor(private readonly dice: Dice) {}

  /** Which sign a shop gets. */
  sign(sells = ""): number {
    const all = KINDS.flatMap(([, signs]) => signs);
    const fits = KINDS.find(([kinds]) => kinds.test(sells))?.[1] ?? all.filter(([text]) => PLAIN.includes(text));
    const least = Math.min(...fits.map(([text]) => this.used.get(text) ?? 0));
    const [text, board] = this.dice.pick(fits.filter(([t]) => (this.used.get(t) ?? 0) === least));
    this.used.set(text, least + 1);
    const at = this.list.findIndex((n) => n.text === text);
    return at < 0 ? this.list.push({ text, board }) - 1 : at;
  }
}
