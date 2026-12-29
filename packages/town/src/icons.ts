// The real things people know a place by, from Cape York down to Tasmania. Where each one stands
// comes from OpenStreetMap, and docs/regions says where the sizes do. The names are only ever for
// the map and the menus, never for a sign in the game.

/** Its middle is 0, 0. Along is the way it faces, and across is to the left of that. */
export interface Known {
  name: string;
  at: [lat: number, lon: number];
  turn: number; // degrees anticlockwise from east
  high: number; // to the very top
  level: number; // metres above the sea it stands at, for when it's off the edge of the map
  feet: Array<[along: number, across: number, long: number, wide: number]>; // where nobody can drive
  deck?: { wide: number; thick: number; line: Array<[along: number, across: number, top: number]> }; // of a bridge, from the sea up
  as?: string; // the model it borrows, with its look, what it stands on and what it wears: see bigthings.ts
  far?: number; // metres away it still turns up on the skyline
  near?: number; // and any closer than this it doesn't, because the ground is already that shape
}

type More = Partial<Pick<Known, "turn" | "feet" | "far" | "near">>;

/** One that shares a model. `feet` is how long and wide it is, unless that goes with its height. */
const as = (model: string, name: string, lat: number, lon: number, high: number, level: number, { turn = 0, feet, ...more }: More = {}): Known => {
  const [long, wide] = SPREAD[model.replace(/\d+$/, "")] ?? [0.95, 0.8];
  return { name, at: [lat, lon], turn, high, level, feet: feet ?? [[0, 0, long * high, wide * high]], as: model, ...more };
};
/** Mountains are ground already, so they're only for the skyline. */
const hill = (look: number, name: string, lat: number, lon: number, high: number, level: number, far = 14_000): Known =>
  as(`peak${look}00`, name, lat, lon, high, level, { far, near: 1900, feet: [] });

/** How long and wide each model is for its height. The big things are all the same, see bigthings.ts. */
export const SPREAD: Record<string, [long: number, wide: number]> = {
  lighthouse: [0.45, 0.45], cathedral: [1.25, 0.6], clocktower: [0.3, 0.3], hall: [1.1, 0.75], dome: [2, 1.2], mill: [2.6, 1.2], gaol: [3.4, 2.2], windmill: [0.9, 0.9], turbine: [0.2, 0.7],
  pier: [40, 2.4], stadium: [6.5, 5.6], poppet: [0.6, 0.5], chimney: [0.2, 0.2], stacks: [1.4, 0.5], tower: [0.3, 0.24], peak: [3.2, 3.2], mesa: [2.6, 1.9], sisters: [1.6, 0.6], apostle: [2.4, 0.9],
  dish: [1.1, 1.1], ship: [1.5, 0.7], jumbo: [3.3, 3], submarine: [9, 1], rig: [0.4, 0.4], pagoda: [1.2, 0.85], arch: [1.2, 0.3], pyramid: [1.5, 1.5], carillon: [0.25, 0.25], shaker: [0.32, 0.32],
  needle: [0.13, 0.33], capital: [1.3, 0.8], ruin: [2.6, 0.7], brewery: [1.6, 0.7], funfair: [1.5, 0.65], exhibition: [2.5, 1.4], telecom: [0.2, 0.2], roundel: [0.6, 0.6],
};

export const LANDMARKS = {
  // ---- Far North Queensland
  cooktownlight: as("lighthouse100", "Grassy Hill lighthouse", -15.460823, 145.255351, 10, 156, { far: 3500 }),
  stmarys: as("cathedral400", "St Mary's by the Sea", -16.480741, 145.461415, 12, 5, { turn: 105, feet: [[0, 0, 15, 11]] }),
  mossmanmill: as("mill000", "Mossman Mill", -16.458377, 145.378602, 34, 12, { turn: 84, far: 3000 }),
  marlinwharf: as("marlin220", "Marlin wharf", -16.9195, 145.7816, 13, 3, { far: 2600 }),
  walshspyramid: hill(1, "Walshs Pyramid", -17.129444, 145.800556, 890, 10),
  mulgravemill: as("mill100", "Mulgrave Mill", -17.093908, 145.78895, 40, 15, { turn: 84, far: 3000 }),
  houwang: as("pagoda100", "Hou Wang Temple", -17.277705, 145.471688, 9, 760),
  windyhill: as("turbine000", "Windy Hill", -17.591165, 145.529605, 60, 1080, { far: 5000 }),
  bartlefrere: hill(0, "Mount Bartle Frere", -17.399255, 145.818413, 1500, 60, 22_000),
  innisfailtower: as("shaker300", "Innisfail water tower", -17.528602, 146.034352, 27, 25),
  paronella: as("ruin100", "Paronella Park", -17.652783, 145.957407, 13, 60, { turn: 24 }),
  gumboot: as("gumboot010", "The Golden Gumboot", -17.933951, 145.927168, 13, 20, { far: 3000 }),
  cassowary: as("cassowary040", "The Big Cassowary", -17.897495, 146.091741, 11, 12),
  // ---- North Queensland
  victoriamill: as("mill000", "Victoria Mill", -18.650837, 146.187569, 44, 12, { turn: 4, far: 4500 }),
  hinchinbrook: hill(0, "Hinchinbrook Island", -18.356987, 146.266343, 1100, 5, 24_000),
  castlehill: hill(2, "Castle Hill", -19.2563, 146.8015, 265, 20, 9000),
  sugarshaker: as("shaker000", "The Sugar Shaker", -19.259686, 146.817414, 73, 5, { far: 4000 }),
  burdekinbridge: {
    name: "Burdekin Bridge", at: [-19.640398, 147.394524], turn: 131.6, high: 32, level: 0, feet: [],
    deck: { wide: 12, thick: 2.4, line: [[-553, 0, 15], [-440, 0, 19], [0, 0, 20], [440, 0, 19], [553, 0, 15]] },
  },
  charterstowers: as("hall200", "Stock Exchange", -20.075911, 146.256793, 14, 320, { turn: 160, feet: [[0, 0, 34, 19]] }),
  isastack: as("stacks100", "The Isa stacks", -20.727731, 139.483095, 270, 355, { far: 8000 }),
  mango: as("mango040", "The Big Mango", -20.045683, 148.228344, 12, 8, { far: 3000 }),
  proserpinemill: as("mill200", "Proserpine Mill", -20.397809, 148.582631, 40, 12, { turn: 18, far: 4000 }),
  // ---- Central Queensland
  jumbo: as("jumbo000", "The Longreach jumbo", -23.439861, 144.270562, 19, 190, { turn: 86 }),
  rockycathedral: as("cathedral000", "St Joseph's", -23.385752, 150.506499, 34, 11, { turn: 125 }),
  singingship: as("ship000", "The Singing Ship", -23.256204, 150.829131, 12, 14, { far: 3000 }),
  gladstonestacks: as("stacks000", "The power station", -23.853456, 151.217523, 153, 6, { turn: 70, far: 7000 }),
  bustard: as("lighthouse100", "Bustard Head", -24.022178, 151.764134, 17, 94, { far: 4500 }),
  // ---- Wide Bay
  sandycape: as("lighthouse100", "Sandy Cape", -24.729898, 153.208534, 26, 96, { far: 4500 }),
  barrel: as("barrel030", "The Big Barrel", -24.852645, 152.381237, 11, 17, { turn: 60 }),
  bundytower: as("shaker200", "The old water tower", -24.862488, 152.365807, 39, 13, { far: 2600 }),
  urangan: as("pier000", "Urangan Pier", -25.279557, 152.905885, 9, 0, { turn: 58, feet: [], far: 2600 }),
  maryborough: as("hall100", "Maryborough City Hall", -25.537783, 152.701647, 30, 13, { turn: 51 }),
  bigrig: as("rig000", "The Big Rig", -26.574055, 148.799671, 32, 300, { far: 3000 }),
  doubleisland: as("lighthouse100", "Double Island Point", -25.931957, 153.190687, 14, 88, { far: 5000 }),
  // ---- Sunshine Coast
  ninderry: hill(3, "Mount Ninderry", -26.552483, 152.993901, 290, 15, 8000),
  coolum: hill(2, "Mount Coolum", -26.564135, 153.083402, 205, 5, 7000),
  pineapple: as("pineapple020", "The Big Pineapple", -26.672675, 152.991322, 16, 43, { far: 3500 }),
  caloundralight: as("lighthouse100", "The old Caloundra light", -26.801651, 153.137449, 12, 43),
  beerwah: hill(1, "Mount Beerwah", -26.897025, 152.884678, 510, 40, 14_000),
  coonowrin: hill(4, "Mount Coonowrin", -26.897886, 152.910653, 330, 45, 12_000),
  tibrogargan: hill(2, "Mount Tibrogargan", -26.926817, 152.947371, 330, 35, 11_000),
  capemoreton: as("lighthouse600", "Cape Moreton", -27.031832, 153.465883, 23, 93, { far: 4500 }),
  // ---- Brisbane
  redcliffejetty: as("pier100", "Redcliffe Jetty", -27.226293, 153.116202, 8, 0, { turn: 8, feet: [] }),
  gatewaybridge: {
    name: "Gateway Bridge", at: [-27.442184, 153.099747], turn: 116.4, high: 66, level: 0, feet: [],
    deck: { wide: 26, thick: 4, line: [[-616, 0, 20], [-400, 0, 43], [-130, 0, 63], [0, 0, 65], [130, 0, 63], [400, 0, 43], [616, 0, 20]] },
  },
  langpark: as("stadium100", "Lang Park", -27.464759, 153.009626, 40, 7, { turn: 80, feet: [[0, 0, 262, 190]], far: 3000 }),
  storybridge: {
    name: "Story Bridge", at: [-27.463705, 153.03575], turn: 91.7, high: 74, level: 0, far: 5000,
    feet: [[-141, 0, 16, 32], [141, 0, 16, 32], [-222, 0, 8, 28], [222, 0, 8, 28]],
    deck: { wide: 24, thick: 2.4, line: [[-540, 0, 22], [-222, 0, 33], [0, 0, 35], [222, 0, 33], [290, 0, 31]] },
  },
  meriton: as("tower100", "Infinity Tower", -27.46782, 153.019529, 249, 15, { turn: 132, feet: [[0, 0, 44, 36]], far: 7000 }),
  brisbanecityhall: as("hall000", "Brisbane City Hall", -27.468957, 153.023496, 92, 20, { turn: 131, feet: [[0, 0, 85, 84]] }),
  brisbanewheel: { name: "The South Bank wheel", at: [-27.475323, 153.020895], turn: 121, high: 60, level: 5, feet: [[0, 0, 32, 14]] },
  skyneedle: as("needle000", "The Skyneedle", -27.477325, 153.014411, 88, 8, { feet: [[0, 0, 11, 11]], far: 3000 }),
  gabba: as("stadium200", "The Gabba", -27.48587, 153.037989, 45, 6, { turn: 172, feet: [[0, 0, 260, 235]], far: 3000 }),
  clevelandlight: as("lighthouse700", "The old Cleveland light", -27.510213, 153.289066, 12, 3),
  // ---- Darling Downs
  toowoombahall: as("hall200", "Toowoomba City Hall", -27.564154, 151.952383, 28, 600, { turn: 172 }),
  stlukes: as("cathedral100", "St Luke's", -27.56984, 151.953471, 26, 610, { turn: 81 }),
  // ---- Gold Coast
  soul: as("tower200", "Soul", -28.00147, 153.430579, 243, 6, { turn: 79, feet: [[0, 0, 44, 36]], far: 6000 }),
  q1: { name: "Q1", at: [-28.006235, 153.429706], turn: 129, high: 322.5, level: 6, feet: [[0, 0, 49, 38]], far: 14_000 },
  currumbinrock: as("mesa100", "Currumbin Rock", -28.132458, 153.490349, 13, 0, { turn: 50, feet: [[0, 0, 41, 22]] }),
  // ---- Northern Rivers
  condongmill: as("mill100", "Condong Mill", -28.314103, 153.43529, 40, 5, { turn: 81, far: 4000 }),
  wollumbin: hill(1, "Wollumbin", -28.3968, 153.2708, 1100, 20, 26_000),
  byronlight: as("lighthouse000", "Cape Byron lighthouse", -28.638555, 153.636339, 22, 94, { turn: 83, far: 5000 }),
  prawn: as("prawn010", "The Big Prawn", -28.863743, 153.532584, 13, 5, { far: 3500 }),
  yambalight: as("lighthouse800", "Yamba lighthouse", -29.432462, 153.364038, 17, 27, { far: 3000 }),
  graftoncathedral: as("cathedral100", "Grafton cathedral", -29.693098, 152.934791, 24, 9, { turn: 159 }),
  graftonbridge: {
    name: "The old Grafton bridge", at: [-29.697524, 152.942029], turn: 101, high: 24, level: 0, feet: [],
    deck: { wide: 10, thick: 6, line: [[-258, 0, 13], [-200, 0, 15], [200, 0, 15], [258, 0, 13]] },
  },
  standingstones: as("mesa200", "The Standing Stones", -29.741495, 151.752667, 8, 1130),
  // ---- Mid North Coast
  banana: as("banana000", "The Big Banana", -30.274794, 153.133899, 11, 36, { turn: 128, far: 4500 }),
  trialbay: as("gaol100", "Trial Bay Gaol", -30.877372, 153.070148, 14, 20, { turn: 165, feet: [[0, 0, 119, 105]] }),
  smokycape: as("lighthouse000", "Smoky Cape", -30.92285, 153.087487, 17, 110, { far: 5000 }),
  tackingpoint: as("lighthouse400", "Tacking Point", -31.475606, 152.937255, 8, 30, { far: 2600 }),
  oyster: as("oyster210", "The Big Oyster", -31.900246, 152.488505, 11, 8, { turn: 5 }),
  crowdyhead: as("lighthouse000", "Crowdy Head", -31.843429, 152.753573, 9, 39),
  sugarloaf: as("lighthouse000", "Sugarloaf Point", -32.44101, 152.539116, 15, 55, { far: 3500 }),
  tomaree: hill(3, "Tomaree Head", -32.716573, 152.187049, 160, 2, 7000),
  portstephens: as("lighthouse500", "Point Stephens", -32.747049, 152.201385, 21, 19, { far: 4000 }),
  // ---- Hunter and Central Coast
  maitlandgaol: as("gaol000", "Maitland Gaol", -32.74521, 151.589786, 17, 29, { turn: 125, feet: [[0, 0, 240, 96]] }),
  nobbys: as("lighthouse000", "Nobbys Head", -32.91857, 151.798401, 10, 28, { far: 5000 }),
  newcastlecathedral: as("cathedral200", "Christ Church Cathedral", -32.92846, 151.7801, 38, 40, { turn: 163, far: 2600 }),
  norahhead: as("lighthouse000", "Norah Head", -33.281648, 151.576348, 27, 21, { far: 4000 }),
  skillion: as("mesa000", "The Skillion", -33.451039, 151.451726, 38, 0, { near: 700, feet: [], far: 4000 }),
  // ---- Sydney
  barrenjoey: as("lighthouse500", "Barrenjoey lighthouse", -33.580188, 151.329826, 20, 97, { turn: 119, far: 7000 }),
  bahai: as("dome100", "The House of Worship", -33.685442, 151.258716, 38, 203, { feet: [[0, 0, 33, 33]], far: 4000 }),
  hornby: as("lighthouse200", "Hornby lighthouse", -33.833563, 151.281005, 9, 25, { far: 3000 }),
  macquarielight: as("lighthouse500", "Macquarie lighthouse", -33.853942, 151.285191, 26, 79, { far: 4000 }),
  gladesvillebridge: {
    name: "Gladesville Bridge", at: [-33.842164, 151.147861], turn: 131.2, high: 44, level: 0, far: 3500, feet: [[-155, 0, 12, 28], [155, 0, 12, 28]],
    deck: { wide: 26, thick: 2, line: [[-291, 0, 26], [-150, 0, 38], [0, 0, 42], [150, 0, 38], [291, 0, 26]] },
  },
  lunaparksydney: as("funfair000", "The funfair at Milsons Point", -33.84777, 151.21005, 27, 3, { turn: 18, far: 2600 }),
  harbourbridge: {
    name: "Sydney Harbour Bridge", at: [-33.852287, 151.210699], turn: 62.3, high: 134, level: 0, far: 9000,
    feet: [[-280, 0, 56, 62], [280, 0, 56, 62]],
    deck: { wide: 48.8, thick: 4, line: [[-700, 0, 44], [-300, 0, 53], [0, 0, 57], [300, 0, 53], [430, 0, 50]] },
  },
  operahouse: { name: "Sydney Opera House", at: [-33.85712, 151.21516], turn: 0, high: 67, level: 4, feet: [[-4, 5, 112, 165]], far: 4000 },
  sydneyobs: as("dome300", "Sydney Observatory", -33.859556, 151.204575, 18, 42, { feet: [[0, 0, 30, 21]] }),
  crownsydney: as("tower300", "The Barangaroo tower", -33.862028, 151.201049, 271, 4, { feet: [[0, 0, 66, 66]], far: 7000 }),
  sydneytower: { name: "Sydney Tower", at: [-33.87049, 151.208941], turn: 0, high: 309, level: 20, feet: [[0, 0, 11, 11]], far: 12_000 },
  anzacbridge: {
    name: "Anzac Bridge", at: [-33.869113, 151.185688], turn: 161.9, high: 120, level: 0, far: 5000, feet: [[-172, 0, 14, 40], [172, 0, 14, 40]],
    deck: { wide: 32, thick: 2.4, line: [[-400, 0, 12], [-172, 0, 28], [0, 0, 31], [172, 0, 28], [400, 0, 12]] },
  },
  stmaryscathedral: as("cathedral000", "St Mary's Cathedral", -33.871244, 151.213403, 75, 30, { turn: 83, feet: [[0, 0, 110, 52]], far: 2600 }),
  qvb: as("dome200", "The Queen Victoria Building", -33.87177, 151.206692, 58, 20, { turn: 93, feet: [[0, 0, 187, 31]] }),
  sydneytownhall: as("hall200", "Sydney Town Hall", -33.873209, 151.206178, 57, 22, { turn: 173 }),
  centralstation: as("clocktower200", "Central's clock tower", -33.88279, 151.20608, 85, 16, { feet: [[0, 0, 26, 26]], far: 2600 }),
  scg: as("stadium200", "The Cricket Ground", -33.891386, 151.224753, 42, 40, { turn: 95, feet: [[0, 0, 250, 210]], far: 3000 }),
  stadiumaustralia: as("stadium300", "The Olympic stadium", -33.847114, 151.063384, 58, 14, { turn: 96, feet: [[0, 0, 280, 270]], far: 6000 }),
  parramattastadium: as("stadium100", "The Parramatta stadium", -33.808591, 151.000046, 34, 12, { turn: 76, feet: [[0, 0, 210, 170]], far: 3000 }),
  // ---- Blue Mountains and the west
  threesisters: as("sisters000", "The Three Sisters", -33.735356, 150.314963, 150, 780, { turn: 20, feet: [], near: 500, far: 6000 }),
  bathurstcarillon: as("clocktower100", "Bathurst Carillon", -33.417723, 149.579201, 30, 655),
  canobolas: hill(3, "Mount Canobolas", -33.3443, 148.98221, 500, 880, 18_000),
  dubbogaol: as("gaol100", "Old Dubbo Gaol", -32.245863, 148.6024, 11, 262, { feet: [[0, 0, 60, 40]] }),
  parkesdish: as("dish000", "The Dish", -32.998601, 148.262423, 64, 370, { far: 8000 }),
  siding: as("dome300", "Siding Spring", -31.27401, 149.068869, 50, 1110, { feet: [[0, 0, 40, 40]], far: 9000 }),
  guitar: as("guitar110", "The Big Golden Guitar", -31.127568, 150.923622, 13, 395, { far: 3500 }),
  brokenhill: as("poppet200", "The Line of Lode", -31.962147, 141.467295, 30, 340, { far: 4000 }),
  // ---- Canberra and the south west
  merino: as("sheep010", "The Big Merino", -34.772584, 149.691458, 15, 640, { turn: 147, far: 3500 }),
  telstratower: as("telecom000", "Black Mountain Tower", -35.275535, 149.097773, 195, 805, { far: 9000 }),
  warmemorial: as("dome000", "The War Memorial", -35.280588, 149.148947, 30, 590, { turn: 54, feet: [[0, 0, 90, 50]], far: 3000 }),
  canberracarillon: as("carillon000", "The National Carillon", -35.298498, 149.141742, 50, 557, { turn: 145, far: 3000 }),
  parliament: as("capital000", "Parliament House", -35.30756, 149.124604, 107, 590, { turn: 0, far: 6000 }),
  tuckerbox: as("beagle400", "The Dog on the Tuckerbox", -35.001055, 148.110533, 9, 255),
  trout: as("trout030", "The Big Trout", -35.997327, 148.774608, 12, 925, { far: 3000 }),
  submarine: as("submarine000", "The Holbrook submarine", -35.718293, 147.317096, 10, 262, { turn: 170, feet: [[0, 0, 88, 10]] }),
  alburymonument: as("clocktower300", "The Monument", -36.079233, 146.90252, 30, 235, { far: 3500 }),
  // ---- Illawarra, the Highlands and the south coast
  keira: hill(3, "Mount Keira", -34.4037, 150.8546, 440, 20, 9000),
  wollongonglight: as("lighthouse000", "The Flagstaff light", -34.4212, 150.9133, 25, 17, { far: 3500 }),
  nantien: as("pagoda000", "Nan Tien Temple", -34.466633, 150.848572, 40, 45, { turn: 24, feet: [[0, 0, 50, 35]], far: 3000 }),
  potato: as("potato040", "The Big Potato", -34.589191, 150.598123, 10, 745, { turn: 170 }),
  kiamalight: { name: "Kiama lighthouse", at: [-34.671811, 150.862589], turn: 0, high: 15.5, level: 17, feet: [[0, 0, 9, 9]], far: 3000 },
  perpendicular: as("lighthouse000", "Point Perpendicular", -35.094162, 150.804171, 21, 75, { far: 5000 }),
  wardenhead: as("lighthouse000", "Warden Head", -35.365575, 150.490919, 20, 20, { far: 3000 }),
  pigeonhouse: hill(4, "Pigeon House", -35.349294, 150.264964, 640, 80, 24_000),
  gulaga: hill(0, "Gulaga", -36.30628, 150.028313, 780, 10, 15_000),
  edenwhale: as("whale040", "The Eden whale", -37.068667, 149.908653, 11, 40),
  greencape: as("lighthouse000", "Green Cape", -37.261453, 150.049476, 29, 25, { far: 4000 }),
  // ---- Gippsland
  gabo: as("lighthouse800", "Gabo Island", -37.5665, 149.916, 47, 8, { far: 11_000 }),
  bairnsdalechurch: as("cathedral100", "St Mary's", -37.826273, 147.627096, 30, 20, { turn: 104 }),
  bairnsdaletower: as("shaker200", "Bairnsdale water tower", -37.826983, 147.626642, 27, 22),
  loyyang: as("stacks200", "The power station", -38.256264, 146.584679, 260, 80, { turn: 90, far: 9000 }),
  traralgonpost: as("clocktower100", "The old post office", -38.194957, 146.537721, 22, 45),
  schanck: as("lighthouse100", "Cape Schanck", -38.49283, 144.886439, 21, 69, { far: 5000 }),
  // ---- Melbourne
  pentridge: as("gaol000", "The old Pentridge gaol", -37.736261, 144.968847, 20, 62, { turn: 82, feet: [] }),
  exhibition: as("exhibition000", "The Royal Exhibition Building", -37.804629, 144.971519, 68, 45, { turn: 172, feet: [[0, 0, 150, 85]], far: 2600 }),
  statelibrary: as("dome000", "The State Library", -37.809708, 144.965477, 38, 38, { turn: 110, feet: [[0, 0, 90, 60]] }),
  stpatricks: as("cathedral300", "St Patrick's", -37.810131, 144.976359, 105, 40, { turn: 43, feet: [[0, 0, 99, 51]], far: 2600 }),
  melbournestar: as("brisbanewheel000", "The Docklands wheel", -37.811871, 144.937608, 120, 4, { turn: 15, feet: [[0, 0, 64, 28]], far: 4500 }),
  docklands: as("stadium300", "The Docklands stadium", -37.816552, 144.947551, 44, 6, { turn: 20, feet: [[0, 0, 250, 235]], far: 3000 }),
  stpauls: as("cathedral300", "St Paul's", -37.816782, 144.967618, 96, 12, { turn: 110, feet: [[0, 0, 92, 44]] }),
  flindersstreet: { name: "Flinders Street Station", at: [-37.817848, 144.967132], turn: 20.2, high: 45, level: 6, feet: [[-161, 9.3, 266, 13], [-7, 0, 45, 32]] },
  rialto: as("tower400", "The Rialto", -37.818713, 144.957479, 251, 10, { turn: 111, feet: [[0, 0, 60, 48]], far: 7000 }),
  bolte: {
    name: "Bolte Bridge", at: [-37.819331, 144.932296], turn: 73.4, high: 140, level: 0, far: 6000, feet: [],
    deck: { wide: 34, thick: 3, line: [[-333, 0, 18], [-120, 0, 27], [0, 0, 29], [120, 0, 27], [333, 0, 18]] },
  },
  mcg: { name: "The Melbourne Cricket Ground", at: [-37.820017, 144.983347], turn: 90, high: 85, level: 10, feet: [[0, 0, 300, 290]], far: 4500 },
  artsspire: { name: "The Arts Centre spire", at: [-37.821496, 144.968426], turn: 0, high: 162, level: 8, feet: [[0, 0, 44, 44]], far: 4500 },
  eureka: as("tower500", "Eureka Tower", -37.82154, 144.96455, 297, 6, { turn: 129, feet: [[0, 0, 56, 42]], far: 11_000 }),
  westgate: {
    name: "West Gate Bridge", at: [-37.829774, 144.898579], turn: 144.5, high: 104, level: 0, far: 9000, feet: [[-168, 0, 8, 10], [168, 0, 8, 10]],
    deck: { wide: 36, thick: 4, line: [[-620, 0, 34], [-300, 0, 53], [0, 0, 58], [300, 0, 53], [620, 0, 34]] },
  },
  shrine: as("pyramid000", "The Shrine", -37.830532, 144.973447, 28, 28, { turn: 110, far: 2600 }),
  williamstownlight: as("clocktower400", "The Williamstown timeball", -37.866851, 144.91271, 26, 4, { far: 3000 }),
  lunaparkmelbourne: as("funfair100", "The funfair at St Kilda", -37.86775, 144.97645, 24, 4, { turn: 250, far: 3000 }),
  // ---- Geelong, the Great Ocean Road and the west
  geelongwheel: as("brisbanewheel100", "The Geelong wheel", -38.1438, 144.3613, 40, 4, { turn: 70 }),
  lonsdale: as("lighthouse000", "Point Lonsdale", -38.291999, 144.613919, 21, 15, { far: 4000 }),
  queenscliffblack: as("lighthouse300", "The black lighthouse", -38.271597, 144.661852, 18, 18, { far: 2600 }),
  queenscliff: as("lighthouse000", "The white lighthouse", -38.273778, 144.659308, 22, 14),
  splitpoint: as("lighthouse100", "Split Point", -38.468003, 144.104468, 34, 36, { far: 5000 }),
  capeotway: as("lighthouse600", "Cape Otway", -38.856781, 143.511819, 20, 75, { far: 6000 }),
  apostles: as("apostle000", "The Twelve Apostles", -38.6635, 143.1035, 46, 0, { turn: 149, feet: [], near: 700, far: 9000 }),
  griffiths: as("lighthouse600", "Griffiths Island", -38.390964, 142.254592, 12, 4, { far: 3500 }),
  capenelson: as("lighthouse100", "Cape Nelson", -38.430933, 141.542898, 24, 50, { far: 5000 }),
  // ---- Goldfields and the north of Victoria
  archofvictory: as("arch000", "The Arch of Victory", -37.553302, 143.813264, 17, 460, { turn: 62, feet: [[-7.5, 0, 6, 5], [7.5, 0, 6, 5]] }),
  ballarathall: as("hall100", "Ballarat Town Hall", -37.562308, 143.856612, 40, 440, { turn: 172 }),
  sovereignhill: as("poppet000", "The Ballarat diggings", -37.579032, 143.86559, 24, 455, { far: 3000 }),
  buninyong: hill(3, "Mount Buninyong", -37.655075, 143.924567, 290, 460, 10_000),
  bendigocathedral: as("cathedral300", "Sacred Heart", -36.760103, 144.274023, 87, 225, { turn: 28, feet: [[0, 0, 82, 50]], far: 3500 }),
  centraldeborah: as("poppet100", "Central Deborah", -36.764673, 144.270258, 26, 222, { turn: 38, far: 2600 }),
  hangingrock: as("mesa300", "Hanging Rock", -37.330193, 144.59426, 105, 600, { near: 900, feet: [], far: 7000 }),
  macedon: as("needle100", "The Memorial Cross", -37.389522, 144.576869, 21, 990, { far: 5000 }),
  cod: as("cod240", "The Big Murray Cod", -35.341259, 143.561916, 12, 72, { far: 3000 }),
  koala: as("koala040", "The Giant Koala", -36.91824, 142.514042, 14, 165, { turn: 48, far: 3000 }),
  kelly: as("bushranger010", "The big bushranger", -36.463767, 146.222251, 11, 230, { turn: 9 }),
  // ---- Tasmania
  thenut: as("mesa000", "The Nut", -40.7625, 145.3035, 140, 2, { near: 800, feet: [], far: 9000 }),
  tablecape: as("lighthouse000", "Table Cape", -40.946531, 145.729135, 25, 141, { far: 6000 }),
  penguin: as("penguin040", "The Big Penguin", -41.113359, 146.072627, 10, 6, { far: 2600 }),
  merseybluff: as("lighthouse200", "Mersey Bluff", -41.158729, 146.355506, 16, 24, { far: 4000 }),
  roland: hill(2, "Mount Roland", -41.4655, 146.2735, 1000, 230, 24_000),
  lowhead: as("lighthouse600", "Low Head", -41.055533, 146.789434, 19, 25, { far: 4500 }),
  eddystone: as("lighthouse500", "Eddystone Point", -40.993068, 148.347737, 35, 15, { far: 6000 }),
  launcestonpost: as("clocktower100", "The post office clock", -41.435475, 147.137722, 40, 12),
  pennyroyal: as("windmill000", "The Penny Royal windmill", -41.4408, 147.13059, 17, 10),
  evandaletower: as("shaker200", "Evandale water tower", -41.568096, 147.242432, 17, 172),
  rossbridge: {
    name: "Ross Bridge", at: [-42.030766, 147.489744], turn: 175, high: 9, level: 176, feet: [],
    deck: { wide: 9, thick: 1.6, line: [[-24, 0, 7], [0, 0, 7.6], [24, 0, 7]] },
  },
  callington: as("windmill100", "Callington Mill", -42.29894, 147.376067, 18, 410, { far: 2600 }),
  mountowen: hill(1, "Mount Owen", -42.098011, 145.604049, 950, 150, 9000),
  richmondbridge: {
    name: "Richmond Bridge", at: [-42.733841, 147.439979], turn: 174, high: 9, level: 6, feet: [],
    deck: { wide: 9, thick: 1.6, line: [[-28, 0, 7], [0, 0, 7.8], [28, 0, 7]] },
  },
  tasmanbridge: {
    name: "Tasman Bridge", at: [-42.864885, 147.34381], turn: 6.7, high: 60.5, level: 0, far: 6000,
    feet: [],
    deck: {
      wide: 17.5, thick: 2.6,
      // Up over the ships and down again, then round to the left at the far end.
      line: [[-520, 0, 15], [-475, 0, 18], [-300, 0, 36], [-150, 0, 46.5], [0, 0, 50], [150, 0, 46.5], [300, 0, 37], [475, 0, 25], [560, 9, 20], [650, 36, 15], [749, 89, 11]],
    },
  },
  stgeorges: as("cathedral500", "St George's", -42.891451, 147.3322, 32, 40, { turn: 47 }),
  kunanyi: hill(0, "kunanyi / Mount Wellington", -42.896007, 147.237305, 1200, 60, 20_000),
  cascade: as("brewery000", "The old brewery", -42.896955, 147.292971, 36, 110, { turn: 21, far: 2600 }),
  wrestpoint: as("roundel000", "Wrest Point", -42.901585, 147.336959, 73, 4, { feet: [[0, 0, 40, 40]], far: 5000 }),
  shottower: as("chimney100", "The Shot Tower", -42.957981, 147.337474, 48, 105, { far: 4000 }),
  portarthur: as("ruin000", "Port Arthur", -43.147967, 147.85017, 21, 4, { turn: 145, feet: [[0, 0, 78, 20]], far: 2600 }),
  bruny: as("lighthouse000", "Cape Bruny", -43.491056, 147.142344, 13, 95, { far: 7000 }),
} satisfies Record<string, Known>;

export type Famed = keyof typeof LANDMARKS;
/** Any of them, without saying which. */
export const known = (what: Famed): Known => LANDMARKS[what];

/** Which part of the coast each lot is from, by the first one in it. They run north to south. */
export const PARTS: Array<[name: string, from: Famed]> = [
  ["Far North Queensland", "cooktownlight"],
  ["North Queensland", "victoriamill"],
  ["Central Queensland", "jumbo"],
  ["Wide Bay", "sandycape"],
  ["Sunshine Coast", "ninderry"],
  ["Brisbane", "redcliffejetty"],
  ["Darling Downs", "toowoombahall"],
  ["Gold Coast", "soul"],
  ["Northern Rivers", "condongmill"],
  ["Mid North Coast", "banana"],
  ["Hunter and Central Coast", "maitlandgaol"],
  ["Sydney", "barrenjoey"],
  ["Blue Mountains and the west", "threesisters"],
  ["Canberra and the south west", "merino"],
  ["Illawarra, the Highlands and the south coast", "keira"],
  ["Gippsland", "gabo"],
  ["Melbourne", "pentridge"],
  ["Geelong, the Great Ocean Road and the west", "geelongwheel"],
  ["Goldfields and the north of Victoria", "archofvictory"],
  ["Tasmania", "thenut"],
];
