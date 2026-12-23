// Fixed 1981 world. The model may rename things; it may not change this graph.
// Exits come from _____.bas D%() plus the C±1/2/4 rule in __.bas, not from the 2025 page.

export const START_ROOM = 3;
export const START_MONEY = 1000;
export const CARRY_LIMIT = 8; // __.bas refuses a take only when the count is already greater than 7
export const LIQUOR_NUMBER = "555-0987";
export const DATE_NUMBER = "555-6969";
export const AUTHOR_NUMBER = "555-0439";
export const CURTAIN_PASSWORD = "BELLYBUTTON";
export const TV_CHANNEL = 6;

export const EXIT_PATTERNS = {
  1: ["north", "east"],
  2: ["south"],
  3: ["north", "west"],
  4: ["north", "east", "west"],
  5: ["west", "up"],
  6: ["west"],
  7: ["north"],
  8: ["south", "east"],
  9: ["north", "down"],
  10: ["south", "down"],
  11: ["south", "east", "west"],
  12: ["east", "up"],
  13: ["south", "west", "down"],
  14: ["west", "down"],
  15: ["south", "west"],
  16: [],
  17: ["north", "east", "up"],
  18: ["up"],
  19: ["east"],
};

export const EXIT_PHRASES = {
  1: "north and east",
  2: "south",
  3: "north and west",
  4: "north, east and west",
  5: "west and up",
  6: "west",
  7: "north",
  8: "south and east",
  9: "north and down",
  10: "south and down",
  11: "south, east and west",
  12: "east and up",
  13: "south, west and down",
  14: "west and down",
  15: "south and west",
  16: "by magic",
  17: "north, east and up",
  18: "up",
  19: "east",
};

export const STEP = { north: 1, south: -1, east: 2, west: -2, up: 4, down: -4 };

// Initial D% from _____.bas. Room 3, 8, and 23 change during play.
export const START_PATTERNS = {
  1: 1, 2: 2, 3: 3, 4: 2, 5: 5, 6: 6, 7: 7, 8: 19, 9: 9, 10: 13,
  11: 1, 12: 2, 13: 4, 14: 2, 15: 5, 16: 1, 17: 8, 18: 6, 19: 14, 20: 7,
  21: 8, 22: 1, 23: 2, 24: 6, 25: 12, 26: 18, 27: 6, 28: 16, 29: 9, 30: 10,
};

export const ROOMS = {
  1: { role: "hallway", classic: "Hallway", short: "I'M IN A HALLWAY." },
  2: { role: "bathroom", classic: "Bathroom", short: "I'M IN A BATHROOM." },
  3: { role: "bar", classic: "Bar", short: "I'M IN A SLEAZY BAR." },
  4: { role: "bar street", classic: "Street outside the bar", short: "I'M ON A STREET OUTSIDE THE BAR." },
  5: { role: "back room", classic: "Back room", short: "I'M IN THE BACKROOM." },
  6: { role: "dumpster", classic: "Dumpster", short: "I'M IN A FILTHY DUMPSTER!" },
  7: { role: "room broken into", classic: "Room broken into", short: "I'M INSIDE THE ROOM I BROKE INTO!" },
  8: { role: "window ledge", classic: "Window ledge", short: "I'M ON A WINDOW LEDGE." },
  9: { role: "upstairs bedroom", classic: "Upstairs bedroom", short: "I'M IN THE UPSTAIRS BEDROOM." },
  10: { role: "upstairs balcony", classic: "Balcony", short: "I'M ON THE UPSTAIRS BALCONY." },
  11: { role: "downtown street", classic: "Downtown street", short: "I'M ON A DOWNTOWN STREET." },
  12: { role: "marriage center", classic: "Marriage center", short: "I'M IN A QUICKIE MARRIAGE CENTER." },
  13: { role: "casino", classic: "Casino", short: "I'M IN THE MAIN CASINO ROOM." },
  14: { role: "blackjack room", classic: "Blackjack room", short: "I'M IN THE '21 ROOM'." },
  15: { role: "hotel lobby", classic: "Hotel lobby", short: "I'M IN THE LOBBY OF THE HOTEL." },
  16: { role: "honeymoon suite", classic: "Honeymoon suite", short: "I'M IN THE HONEYMOON SUITE." },
  17: { role: "hotel hallway", classic: "Hotel hallway", short: "I'M IN THE HOTEL HALLWAY." },
  18: { role: "honeymoon balcony", classic: "Honeymoon balcony", short: "I'M ON THE HONEYMOON BALCONY." },
  19: { role: "registration desk", classic: "Registration desk", short: "I'M AT THE HOTEL DESK." },
  20: { role: "phone booth", classic: "Phone booth", short: "I'M IN A TELEPHONE BOOTH." },
  21: { role: "disco", classic: "Disco", short: "I'M IN THE DISCO." },
  22: { role: "residential street", classic: "Residential street", short: "I'M ON A RESIDENTIAL STREET." },
  23: { role: "disco entrance", classic: "Disco entrance", short: "I'M IN THE DISCO'S ENTRANCE." },
  24: { role: "pharmacy", classic: "Pharmacy", short: "I'M IN THE PHARMACY." },
  25: { role: "penthouse foyer", classic: "Penthouse foyer", short: "I'M IN THE PENTHOUSE FOYER." },
  26: { role: "jacuzzi", classic: "Jacuzzi", short: "I'M IN THE JACUZZI!" },
  27: { role: "kitchen", classic: "Kitchen", short: "I'M IN THE KITCHEN." },
  28: { role: "garden", classic: "Garden", short: "I'M IN THE GARDEN." },
  29: { role: "living room", classic: "Living room", short: "I'M IN THE LIVING ROOM." },
  30: { role: "porch", classic: "Porch", short: "I'M ON THE PENTHOUSE PORCH." },
};

// Portable items keep their puzzle jobs. People and fixtures are scenery.
export const ITEMS = {
  newspaper: { name: "newspaper", aliases: ["paper", "news", "gazette"], portable: true },
  ring: { name: "wedding ring", aliases: ["ring", "wedding"], portable: true },
  whiskey: { name: "shot of whiskey", aliases: ["whiskey", "shot", "whisky"], portable: true },
  beer: { name: "beer", aliases: ["beer"], portable: true },
  hammer: { name: "hammer", aliases: ["hammer"], portable: true },
  flowers: { name: "flowers", aliases: ["flowers", "flower"], portable: true },
  candy: { name: "candy", aliases: ["candy", "sweet"], portable: true },
  pills: { name: "pills", aliases: ["pills", "pill"], portable: true },
  passcard: { name: "passcard", aliases: ["passcard", "pass", "card"], portable: true },
  knife: { name: "pocket knife", aliases: ["knife"], portable: true },
  magazine: { name: "magazine", aliases: ["magazine"], portable: true },
  protection: { name: "protection", aliases: ["protection", "rubber", "condom"], portable: true },
  wine: { name: "bottle of wine", aliases: ["wine", "bottle"], portable: true },
  wallet: { name: "wallet", aliases: ["wallet"], portable: true },
  doll: { name: "inflatable doll", aliases: ["doll"], portable: true },
  apple: { name: "apple", aliases: ["apple"], portable: true },
  pitcher: { name: "pitcher", aliases: ["pitcher"], portable: true },
  rope: { name: "rope", aliases: ["rope"], portable: true },
  remote: { name: "remote control", aliases: ["remote", "control", "unit", "controller"], portable: true },
  seeds: { name: "seeds", aliases: ["seeds", "seed"], portable: true },
  garbage: { name: "garbage", aliases: ["garbage", "trash"], portable: true },
  core: { name: "apple core", aliases: ["core"], portable: true },
  mushroom: { name: "mushroom", aliases: ["mushroom"], portable: true },
  stool: { name: "stool", aliases: ["stool"], portable: true },
  desk: { name: "desk", aliases: ["desk", "drawer"], portable: false },
  basin: { name: "washbasin", aliases: ["basin", "washbasin", "wash"], portable: false },
  graffiti: { name: "graffiti", aliases: ["graffiti", "grafitti"], portable: false },
  mirror: { name: "mirror", aliases: ["mirror"], portable: false },
  toilet: { name: "toilet", aliases: ["toilet"], portable: false },
  button: { name: "button", aliases: ["button"], portable: false },
  curtain: { name: "curtain", aliases: ["curtain"], portable: false },
  sign: { name: "sign", aliases: ["sign"], portable: false },
  tv: { name: "television", aliases: ["tv", "television"], portable: false },
  slots: { name: "slot machines", aliases: ["slots", "slot", "machines"], portable: false },
  cards: { name: "cards", aliases: ["cards"], portable: false },
  ashtray: { name: "ashtray", aliases: ["ashtray"], portable: false },
  bed: { name: "bed", aliases: ["bed"], portable: false },
  peephole: { name: "peephole", aliases: ["peephole", "hole"], portable: false },
  rack: { name: "display rack", aliases: ["rack", "display"], portable: false },
  door: { name: "door", aliases: ["door"], portable: false },
  phone: { name: "telephone", aliases: ["telephone", "phone"], portable: false },
  closet: { name: "closet", aliases: ["closet"], portable: false },
  sink: { name: "sink", aliases: ["sink"], portable: false },
  cabinet: { name: "cabinet", aliases: ["cabinet"], portable: false },
  elevator: { name: "elevator", aliases: ["elevator"], portable: false },
  plant: { name: "plant", aliases: ["plant"], portable: false },
  bushes: { name: "bushes", aliases: ["bushes", "bush"], portable: false },
  tree: { name: "tree", aliases: ["tree"], portable: false },
  window: { name: "window", aliases: ["window"], portable: false },
  radio: { name: "radio", aliases: ["radio"], portable: true },
  billboard: { name: "billboard", aliases: ["billboard"], portable: false },
  table: { name: "table", aliases: ["table"], portable: false },
};

export const PEOPLE = {
  businessman: { role: "businessman", classic: "businessman", aliases: ["businessman", "man", "guy"] },
  bartender: { role: "bartender", classic: "bartender", aliases: ["bartender", "barman"] },
  doorman: { role: "doorman", classic: "doorman", aliases: ["doorman", "dude", "guard", "pimp"] },
  upstairsWoman: { role: "woman upstairs", classic: "woman upstairs", aliases: ["woman", "her"] },
  preacher: { role: "officiant", classic: "preacher", aliases: ["preacher", "officiant"] },
  dealer: { role: "dealer", classic: "dealer", aliases: ["dealer"] },
  clerk: { role: "desk clerk", classic: "desk clerk", aliases: ["clerk", "blonde", "receptionist"] },
  waitress: { role: "waitress", classic: "waitress", aliases: ["waitress"] },
  discoWoman: { role: "woman at the disco", classic: "woman at the disco", aliases: ["woman", "girl", "eve"] },
  bum: { role: "man on the street", classic: "bum", aliases: ["bum", "man"] },
  jacuzziWoman: { role: "woman in the jacuzzi", classic: "woman in the jacuzzi", aliases: ["woman", "girl", "eve"] },
  pharmacist: { role: "pharmacist", classic: "pharmacist", aliases: ["pharmacist", "druggist"] },
};

export const START_ROOM_ITEMS = {
  1: ["desk", "flowers"],
  2: ["basin", "graffiti", "mirror", "toilet"],
  3: ["button", "curtain"],
  4: ["sign"],
  5: ["tv"],
  6: ["garbage"],
  7: ["pills"],
  8: ["window"],
  9: ["candy"],
  10: ["billboard"],
  11: ["sign"],
  12: [],
  13: ["slots"],
  14: ["cards"],
  15: ["plant"],
  16: ["bed"],
  17: ["ashtray"],
  18: ["peephole", "radio"],
  19: ["button", "elevator"],
  20: ["phone"],
  21: ["table"],
  22: ["sign"],
  23: ["door"],
  24: ["rack", "protection"],
  25: ["button", "elevator"],
  26: [],
  27: ["cabinet", "sink"],
  28: ["stool", "hammer", "mushroom"],
  29: ["closet"],
  30: ["phone"],
};

export const START_PEOPLE = {
  1: ["businessman"],
  3: ["bartender"],
  5: ["doorman"],
  9: ["upstairsWoman"],
  12: ["preacher"],
  14: ["dealer"],
  19: ["clerk"],
  21: ["waitress", "discoWoman"],
  22: ["bum"],
  24: ["pharmacist"],
  26: ["jacuzziWoman"],
};

export const TAXI_STREETS = { 4: "bar", 11: "casino", 22: "disco" };
export const TAXI_DEST = { bar: 4, casino: 11, disco: 22 };

export const FALLBACK_CAST = {
  businessman: { name: "Harlan", age: 54, job: "night-shift businessman", voice: "dry and tired" },
  bartender: { name: "Ruth", age: 47, job: "bartender", voice: "flat and practical" },
  doorman: { name: "Vince", age: 41, job: "doorman", voice: "bored and blunt" },
  upstairsWoman: { name: "Marisol", age: 33, job: "upstairs companion", voice: "wry and direct" },
  preacher: { name: "Owen Pell", age: 62, job: "marriage officiant", voice: "brisk" },
  dealer: { name: "Ned", age: 38, job: "blackjack dealer", voice: "even" },
  clerk: { name: "Celeste", age: 29, job: "hotel desk clerk", voice: "polished and tired" },
  waitress: { name: "June", age: 36, job: "disco waitress", voice: "quick" },
  discoWoman: { name: "Elena", age: 28, job: "disco regular", voice: "warm and careful" },
  bum: { name: "Mickey", age: 58, job: "man on the residential street", voice: "hoarse" },
  jacuzziWoman: { name: "Priya", age: 31, job: "penthouse guest", voice: "calm" },
  pharmacist: { name: "Samir", age: 45, job: "pharmacist", voice: "quiet" },
};

export function resolveItem(token, aliases) {
  if (!token) return null;
  const t = token.toLowerCase();
  if (aliases && aliases[t]) return aliases[t];
  for (const [id, item] of Object.entries(ITEMS)) {
    if (id === t || item.name === t || item.aliases.includes(t)) return id;
    if (item.aliases.some((a) => t.startsWith(a) && a.length >= 4)) return id;
  }
  return null;
}

export function resolvePerson(token, cast, present) {
  if (!token) return null;
  const t = token.toLowerCase();
  for (const id of present) {
    const person = PEOPLE[id];
    const card = cast[id];
    if (!person) continue;
    if (id.toLowerCase() === t || person.role === t || person.classic === t) return id;
    if (card && card.name.toLowerCase() === t) return id;
    if (person.aliases.includes(t)) return id;
    if (card && card.name.toLowerCase().split(" ")[0] === t) return id;
  }
  return null;
}
