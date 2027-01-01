import {
  START_ROOM, START_MONEY, CARRY_LIMIT, LIQUOR_NUMBER, DATE_NUMBER, AUTHOR_NUMBER,
  CURTAIN_PASSWORD, TV_CHANNEL, EXIT_PATTERNS, EXIT_PHRASES, STEP, START_PATTERNS,
  ROOMS, ITEMS, PEOPLE, START_ROOM_ITEMS, START_PEOPLE, TAXI_STREETS, TAXI_DEST,
  FALLBACK_CAST, resolveItem, resolvePerson,
} from "./world.js";
import { ROOM_FALLBACK, CLUES, roomDescription } from "./fallback.js";
import { mulberry32, randomSeed } from "./rng.js";

const REMOVED_VERBS = new Set(["fuck", "screw", "seduce", "rape", "rape"]);
const DIRECTIONS = {
  n: "north", s: "south", e: "east", w: "west", u: "up", d: "down",
  north: "north", south: "south", east: "east", west: "west", up: "up", down: "down",
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function moneyText(n) {
  return `$${n}`;
}

export function createGame(options = {}) {
  const seed = options.seed || randomSeed();
  const rand = mulberry32(seed);
  const roomItems = {};
  for (let i = 1; i <= 30; i++) roomItems[i] = [...(START_ROOM_ITEMS[i] || [])];
  const peopleAt = {};
  for (let i = 1; i <= 30; i++) peopleAt[i] = [...(START_PEOPLE[i] || [])];

  const cast = clone(FALLBACK_CAST);
  const memories = {};
  const trust = {};
  const consent = {};
  for (const id of Object.keys(PEOPLE)) {
    memories[id] = { gifts: [], refused: [], promises: [], insults: 0, usedName: false, declinedEncounter: false };
    trust[id] = 1;
    consent[id] = "open";
  }

  const state = {
    seed,
    room: START_ROOM,
    money: START_MONEY,
    score: 0,
    inventory: ["wallet"],
    roomItems,
    peopleAt,
    patterns: { ...START_PATTERNS },
    flags: {
      deskOpen: false,
      deskSearched: false,
      basinSearched: false,
      ashtraySearched: false,
      rackSearched: false,
      closetOpen: false,
      closetSearched: false,
      cabinetOpen: false,
      stoolClimbed: false,
      bushesKnown: false,
      garbageSearched: false,
      coreSearched: false,
      curtainOpen: false,
      tvOn: false,
      distracted: false,
      protectionWorn: false,
      firstDone: false,
      giftCount: 0,
      candyGiven: false,
      agreedDisco: false,
      married: false,
      wineDelivered: false,
      appleGiven: false,
      restrained: false,
      ropeUsed: false,
      pitcherFull: false,
      waterOn: false,
      dollInflated: false,
      clerkGone: false,
      wineBought: false,
      whiskeySold: false,
      beerSold: false,
      bumHelped: false,
      questionnaireDone: false,
      phoneRinging: false,
      radioHeard: false,
      phoneSeen: false,
      graffitiSeen: false,
      taxiSeen: false,
      passcardRuleSeen: false,
      newspaperRead: false,
      windowBroken: false,
      discoDoorOpen: false,
    },
    answers: ["", "", "", ""],
    cast,
    trust,
    consent,
    memories,
    aliases: {},
    roomText: {},
    seenClues: [],
    journal: [],
    visited: [START_ROOM],
    talkWith: null,
    pending: null,
    dead: false,
    won: false,
    ended: false,
    tone: options.tone || "suggestive",
    classicNames: !!options.classicNames,
    generation: !!options.generation,
    pictures: options.pictures !== false,
    lastCommand: "",
    lastTalk: null,
    talkLog: [],
    undo: null,
  };
  state.randState = seed;
  log(state, "start", "A new night begins in the bar.");
  return state;
}

function log(state, kind, text) {
  state.journal.push({ kind, text, room: state.room, money: state.money, score: state.score });
}

function has(state, item) {
  return state.inventory.includes(item);
}

function roomHas(state, item) {
  return (state.roomItems[state.room] || []).includes(item);
}

function visible(state, item) {
  return has(state, item) || roomHas(state, item);
}

function presentPeople(state) {
  return state.peopleAt[state.room] || [];
}

function personHere(state, id) {
  return presentPeople(state).includes(id);
}

function displayItem(state, id) {
  const item = ITEMS[id];
  if (!item) return id;
  const alias = state.aliases[id];
  if (alias && !state.classicNames) return `${alias} (${item.name})`;
  return item.name;
}

function displayPerson(state, id) {
  if (state.classicNames) return PEOPLE[id].classic;
  return state.cast[id]?.name || PEOPLE[id].role;
}

function displayRoom(state, room = state.room) {
  const info = ROOMS[room];
  if (state.classicNames) return info.classic;
  return state.aliases[`room:${room}`] || info.classic;
}

function exitsNow(state) {
  const pattern = state.patterns[state.room];
  return EXIT_PATTERNS[pattern] || [];
}

function takeFromRoom(state, item) {
  const list = state.roomItems[state.room];
  const i = list.indexOf(item);
  if (i >= 0) list.splice(i, 1);
}

function putInRoom(state, item, room = state.room) {
  if (!state.roomItems[room].includes(item)) state.roomItems[room].push(item);
}

function removeInv(state, item) {
  state.inventory = state.inventory.filter((x) => x !== item);
}

function addInv(state, item) {
  if (!state.inventory.includes(item)) state.inventory.push(item);
}

function noteClue(state, key) {
  if (!state.seenClues.includes(key)) state.seenClues.push(key);
}

function say(lines, text) {
  if (text) lines.push(text);
}

function die(state, lines, reason, permanent = false) {
  state.dead = true;
  say(lines, reason);
  log(state, "death", reason);
  if (permanent) {
    state.ended = true;
    say(lines, "The night ends here.");
    return;
  }
  state.pending = { type: "purgatory", map: shuffleDoors(state) };
  say(lines, "Welcome to purgatory. Three doors stand here. One ends the night, one returns you unharmed, and one leaves you here.");
  say(lines, "Choose door 1, 2, or 3.");
}

function shuffleDoors(state) {
  const rand = mulberry32((state.seed ^ state.journal.length * 2654435761) >>> 0);
  const doors = ["hell", "life", "stay"];
  for (let i = doors.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [doors[i], doors[j]] = [doors[j], doors[i]];
  }
  return doors;
}

function broke(state) {
  return state.money < 100;
}

function lookAround(state, lines, full) {
  const room = state.room;
  say(lines, ROOMS[room].short);
  say(lines, roomDescription(room, state.roomText[room]));
  say(lines, `You are in the ${displayRoom(state)}.`);
  const exits = exitsNow(state);
  if (room === 28) say(lines, "Exits: by magic. The entrance is gone.");
  else say(lines, `Exits: ${exits.length ? exits.join(", ") : EXIT_PHRASES[state.patterns[room]] || "none"}.`);
  const items = state.roomItems[room] || [];
  say(lines, items.length ? `You see: ${items.map((id) => displayItem(state, id)).join(", ")}.` : "You see nothing portable.");
  const people = presentPeople(state);
  if (people.length) say(lines, `Here: ${people.map((id) => displayPerson(state, id)).join(", ")}.`);
  if (state.flags.phoneRinging && room === 30) say(lines, "The telephone rings.");
  if (full) say(lines, `Money: ${moneyText(state.money)}. Score: ${state.score} out of 3.`);
}

function movePerson(state, id, room) {
  for (const list of Object.values(state.peopleAt)) {
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1);
  }
  if (room) state.peopleAt[room].push(id);
}

function canCarry(state) {
  return state.inventory.length < CARRY_LIMIT;
}

function trustWord(n) {
  if (n <= 1) return "wary";
  if (n === 2) return "civil";
  if (n === 3) return "friendly";
  if (n >= 4) return "warm";
  return "open";
}

function bumpTrust(state, id, delta) {
  state.trust[id] = Math.max(0, Math.min(5, (state.trust[id] || 0) + delta));
}

function refuseEncounter(state, id, lines, why) {
  state.consent[id] = "declined";
  state.memories[id].declinedEncounter = true;
  state.memories[id].refused.push(why);
  say(lines, `${displayPerson(state, id)} declines. ${why}`);
  say(lines, "The room stays open. You can talk again later.");
}

function tryEncounter(state, id, lines) {
  if (state.consent[id] === "declined" && (state.trust[id] || 0) < 3) {
    refuseEncounter(state, id, lines, "Not after that. Talk like a person first.");
    return;
  }
  if ((state.trust[id] || 0) < 2) {
    refuseEncounter(state, id, lines, "I don't know you well enough for that.");
    return;
  }
  if (id === "upstairsWoman") {
    if (state.room !== 9) return say(lines, "She is not here.");
    if (state.flags.firstDone) return say(lines, "She says that is enough for one night.");
    if (!state.flags.protectionWorn) {
      die(state, lines, "You went ahead without protection. The night turns bad, and you collapse.");
      return;
    }
    state.consent[id] = "completed";
    state.flags.firstDone = true;
    state.score = 1;
    say(lines, toneFade(state, `${displayPerson(state, id)} agrees. The moment stays behind a closed door.`));
    say(lines, "Your score is 1 out of 3.");
    log(state, "score", "First encounter completed. Score 1.");
    return;
  }
  if (id === "discoWoman" || (state.flags.married && state.room === 16)) {
    if (!state.flags.married || state.room !== 16) {
      refuseEncounter(state, "discoWoman", lines, "Not here, and not before the wedding.");
      return;
    }
    if (!state.flags.wineDelivered) {
      refuseEncounter(state, "discoWoman", lines, "Get me wine. I'm nervous.");
      return;
    }
    if (state.score >= 2) return say(lines, "That part of the night is already done.");
    state.consent.discoWoman = "completed";
    state.score += 1;
    state.flags.restrained = true;
    state.roomItems[16] = state.roomItems[16].filter((x) => x !== "bed");
    putInRoom(state, "rope", 16);
    say(lines, toneFade(state, `${displayPerson(state, "discoWoman")} agrees, then the scene fades.`));
    say(lines, "You are tied to the bed. The rope is the only thing left in reach. You need the pocket knife.");
    say(lines, `Your score is ${state.score} out of 3.`);
    log(state, "score", "Suite encounter completed. You are restrained.");
    return;
  }
  if (id === "jacuzziWoman") {
    if (state.room !== 26) return say(lines, "She is not here.");
    if (!state.flags.appleGiven) {
      refuseEncounter(state, id, lines, "Come back when you have brought me something I actually asked for.");
      return;
    }
    state.consent[id] = "completed";
    state.score = 3;
    state.won = true;
    state.ended = true;
    say(lines, toneFade(state, `${displayPerson(state, id)} smiles at the apple and agrees. The evening ends there.`));
    say(lines, "Your score is 3 out of 3. You finished the night.");
    log(state, "win", "Jacuzzi ending.");
    return;
  }
  refuseEncounter(state, id, lines, "No.");
}

function toneFade(state, line) {
  if (state.tone === "closed") return `${line} The door stays closed.`;
  if (state.tone === "adult") return `${line} What follows is between two willing adults, and the game does not narrate it.`;
  return `${line} The rest is left unsaid.`;
}

function gift(state, item, lines) {
  const here = presentPeople(state);
  if (item === "whiskey" && state.room === 1 && personHere(state, "businessman")) {
    removeInv(state, "whiskey");
    putInRoom(state, "remote");
    say(lines, `${displayPerson(state, "businessman")} takes the whiskey and leaves a remote control.`);
    log(state, "gift", "Gave whiskey, received the remote.");
    return true;
  }
  if (item === "wine" && state.room === 22 && personHere(state, "bum")) {
    if (state.flags.bumHelped) {
      say(lines, `${displayPerson(state, "bum")} waves the wine away.`);
      return true;
    }
    state.flags.bumHelped = true;
    putInRoom(state, "knife");
    say(lines, `${displayPerson(state, "bum")} tells a long, bitter story, then is sick and hands the wine back. A pocket knife is on the ground.`);
    log(state, "gift", "Heard the street story. The knife appeared.");
    return true;
  }
  if (item === "pills" && state.room === 19 && personHere(state, "clerk") && !state.flags.clerkGone) {
    removeInv(state, "pills");
    state.flags.clerkGone = true;
    movePerson(state, "clerk", null);
    say(lines, `${displayPerson(state, "clerk")} takes the pills, pockets them, and leaves the desk.`);
    log(state, "gift", "Desk clerk accepted the pills and left.");
    return true;
  }
  if (item === "apple" && state.room === 26 && personHere(state, "jacuzziWoman")) {
    removeInv(state, "apple");
    state.flags.appleGiven = true;
    bumpTrust(state, "jacuzziWoman", 1);
    say(lines, `${displayPerson(state, "jacuzziWoman")} accepts the apple.`);
    log(state, "gift", "Gave the apple.");
    return true;
  }
  if (state.room === 21 && personHere(state, "discoWoman") && ["candy", "flowers", "ring"].includes(item)) {
    if ((state.trust.discoWoman || 0) < 2) {
      say(lines, `${displayPerson(state, "discoWoman")} hands the ${displayItem(state, item)} back. Talk with her first.`);
      state.memories.discoWoman.refused.push(item);
      return true;
    }
    if (item === "candy" && state.flags.candyGiven) {
      say(lines, "She has already had the candy.");
      return true;
    }
    removeInv(state, item);
    if (item === "candy") state.flags.candyGiven = true;
    state.flags.giftCount += 1;
    state.memories.discoWoman.gifts.push(item);
    bumpTrust(state, "discoWoman", 1);
    say(lines, `${displayPerson(state, "discoWoman")} accepts the ${displayItem(state, item)}.`);
    log(state, "gift", `Disco gift accepted: ${item}.`);
    if (state.flags.giftCount >= 3) {
      state.flags.agreedDisco = true;
      state.consent.discoWoman = "agreed";
      movePerson(state, "discoWoman", 12);
      say(lines, `${displayPerson(state, "discoWoman")} says she will meet you at the marriage center.`);
      log(state, "flag", "Disco agreement reached.");
    }
    return true;
  }
  if (here.length === 1) {
    say(lines, `${displayPerson(state, here[0])} does not take the ${displayItem(state, item)}.`);
    return true;
  }
  return false;
}

function examine(state, noun, lines) {
  const item = resolveItem(noun, state.aliases);
  if (!item || !visible(state, item)) {
    say(lines, "You don't see that here.");
    return;
  }
  const f = state.flags;
  if (item === "desk") {
    if (!f.deskOpen) return say(lines, "The drawer is shut.");
    if (!f.deskSearched) {
      f.deskSearched = true;
      putInRoom(state, "newspaper");
      return say(lines, "The drawer holds a newspaper.");
    }
    return say(lines, "The drawer is empty now.");
  }
  if (item === "basin") {
    if (!f.basinSearched) {
      f.basinSearched = true;
      putInRoom(state, "ring");
      return say(lines, "Something glints in the basin: a wedding ring.");
    }
    return say(lines, "Only the basin remains.");
  }
  if (item === "graffiti") {
    f.graffitiSeen = true;
    noteClue(state, "graffiti");
    return say(lines, CLUES.graffiti);
  }
  if (item === "mirror") return say(lines, "Someone tired looks back.");
  if (item === "toilet") return say(lines, "It has not been flushed in ages.");
  if (item === "button") return say(lines, "The button says PUSH.");
  if (item === "tv") {
    if (!f.tvOn) return say(lines, "Turn it on with TV ON. You need the remote.");
    return say(lines, "The television is on. Choose a channel with TV ON.");
  }
  if (item === "sign") {
    f.taxiSeen = true;
    noteClue(state, "taxi");
    return say(lines, CLUES.taxi);
  }
  if (item === "ashtray") {
    if (!f.ashtraySearched) {
      f.ashtraySearched = true;
      putInRoom(state, "passcard");
      return say(lines, "Under the ashtray is a passcard.");
    }
    return say(lines, "The ashtray is empty.");
  }
  if (item === "rack") {
    if (!f.rackSearched) {
      f.rackSearched = true;
      putInRoom(state, "magazine");
      return say(lines, "A magazine is on the rack. It is for sale.");
    }
    return say(lines, "The rack has been searched.");
  }
  if (item === "door" && state.room === 23) {
    f.passcardRuleSeen = true;
    noteClue(state, "passcard");
    return say(lines, f.discoDoorOpen ? "The door is unlocked." : CLUES.passcard);
  }
  if (item === "phone" && state.room === 20) {
    f.phoneSeen = true;
    noteClue(state, "phone");
    return say(lines, CLUES.phone);
  }
  if (item === "closet") {
    if (!f.closetOpen) return say(lines, "The closet is closed.");
    if (!f.closetSearched) {
      f.closetSearched = true;
      putInRoom(state, "doll", 29);
      return say(lines, "An inflatable doll is in the closet.");
    }
    return say(lines, "The closet is empty.");
  }
  if (item === "cabinet") {
    if (!f.stoolClimbed) return say(lines, "The cabinet is too high.");
    if (!f.cabinetOpen) {
      f.cabinetOpen = true;
      putInRoom(state, "pitcher");
      return say(lines, "A pitcher is in the cabinet.");
    }
    return say(lines, "The cabinet is open and empty.");
  }
  if (item === "sink") return say(lines, CLUES.sink);
  if (item === "plant") {
    if (!f.bushesKnown) {
      f.bushesKnown = true;
      putInRoom(state, "bushes", 15);
      return say(lines, "Behind the plant is a group of bushes.");
    }
    return say(lines, "The plant hides the bushes you already found.");
  }
  if (item === "bushes") return say(lines, "You could enter the bushes.");
  if (item === "tree") {
    if (!roomHas(state, "apple") && !has(state, "apple") && state.room === 28) {
      putInRoom(state, "apple");
      return say(lines, "An apple hangs in the tree.");
    }
    return say(lines, "The tree has already given up its apple.");
  }
  if (item === "window") return say(lines, f.windowBroken ? "The window is smashed." : "The window is shut tight.");
  if (item === "garbage") {
    if (!f.garbageSearched) {
      f.garbageSearched = true;
      putInRoom(state, "core");
      return say(lines, "In the garbage is an apple core.");
    }
    return say(lines, "Just garbage.");
  }
  if (item === "core") {
    if (!f.coreSearched) {
      f.coreSearched = true;
      putInRoom(state, "seeds");
      return say(lines, "The core still holds seeds.");
    }
    return say(lines, "The core is finished.");
  }
  if (item === "newspaper") {
    f.newspaperRead = true;
    noteClue(state, "newspaper");
    return say(lines, CLUES.newspaper);
  }
  if (item === "magazine") {
    noteClue(state, "magazine");
    return say(lines, CLUES.magazine);
  }
  if (item === "radio") return say(lines, "Maybe you should listen to it.");
  if (item === "wallet") return say(lines, `The wallet holds ${moneyText(state.money)}.`);
  if (item === "pills") return say(lines, "The label promises a wild effect. Swallowing them would be a bad idea.");
  if (item === "pitcher") return say(lines, f.pitcherFull ? "The pitcher is full." : "The pitcher is empty.");
  if (item === "doll") return say(lines, f.dollInflated ? "The doll is inflated." : "The doll is rolled up.");
  if (item === "billboard") return say(lines, CLUES.billboard);
  if (item === "peephole") return say(lines, "The peephole looks across at another hotel. A curtain opposite is open, then someone closes it.");
  if (item === "protection") return say(lines, "Plain protection, bought at the pharmacy.");
  if (item === "elevator") return say(lines, "The elevator doors are closed. The button is the way to call it.");
  say(lines, `You see nothing special about the ${displayItem(state, item)}.`);
}

function go(state, dir, lines) {
  if (state.flags.restrained) return say(lines, "You are tied to the bed.");
  const allowed = exitsNow(state);
  if (!allowed.includes(dir)) return say(lines, "You can't go that way.");
  if (state.room === 9 && dir === "north" && state.score === 0) {
    return say(lines, `${displayPerson(state, "upstairsWoman")} asks you to stay until she agrees to the visit.`);
  }
  if (state.room === 17 && dir === "south" && !state.flags.married) {
    return say(lines, "The suite door is locked.");
  }
  if (state.room === 10 && dir === "west" && !state.flags.ropeUsed) {
    die(state, lines, "You step west without the rope and fall.");
    return;
  }
  if (state.room === 23 && dir === "west" && !state.flags.discoDoorOpen) {
    return say(lines, "The disco door is closed. Show the passcard.");
  }
  if (state.room === 5 && dir === "up") {
    if (state.score === 0) {
      if (state.money < 1000) return say(lines, `${displayPerson(state, "doorman")} will not let you up until you have $1000.`);
      state.money -= 1000;
      say(lines, `${displayPerson(state, "doorman")} takes $1000 and lets you pass.`);
      log(state, "money", "Paid $1000 to go upstairs.");
    } else if (!state.flags.distracted) {
      return say(lines, `${displayPerson(state, "doorman")} says no. He is watching the stairs.`);
    }
  }
  if (dir === "down") state.flags.ropeUsed = false;
  state.room += STEP[dir];
  if (state.room !== 3) {
    state.patterns[3] = 3;
    state.flags.curtainOpen = false;
  }
  if (state.room === 23) {
    state.flags.discoDoorOpen = false;
    state.patterns[23] = 2;
  }
  state.talkWith = null;
  if (!state.visited.includes(state.room)) state.visited.push(state.room);
  if (state.room === 15 && state.flags.protectionWorn) {
    die(state, lines, "Someone in the lobby objects violently to the protection you are wearing.");
    return;
  }
  log(state, "move", `Went ${dir} to ${ROOMS[state.room].role}.`);
  lookAround(state, lines, false);
}

function buy(state, noun, lines) {
  const item = resolveItem(noun, state.aliases);
  if (state.money < 100) return say(lines, "You do not have $100.");
  if ((item === "whiskey" || item === "beer") && state.room === 3) {
    if (item === "whiskey" && state.flags.whiskeySold) return say(lines, "The whiskey is sold out for now.");
    if (item === "beer" && state.flags.beerSold) return say(lines, "The beer is sold out for now.");
    state.money -= 100;
    if (item === "whiskey") state.flags.whiskeySold = true;
    if (item === "beer") state.flags.beerSold = true;
    putInRoom(state, item);
    say(lines, `You pay $100. The ${displayItem(state, item)} is on the bar.`);
    log(state, "money", `Bought ${item} for $100.`);
    return;
  }
  if (item === "wine" && state.room === 21) {
    if (state.flags.wineBought) return say(lines, "The waitress says they are out of wine.");
    state.money -= 100;
    state.flags.wineBought = true;
    putInRoom(state, "wine");
    say(lines, "The waitress takes $100 and eventually brings wine.");
    log(state, "money", "Bought wine for $100.");
    return;
  }
  if (item === "protection" && state.room === 24) {
    if (has(state, "protection") || roomHas(state, "protection") && false) return say(lines, "You already have protection.");
    state.money -= 100;
    addInv(state, "protection");
    takeFromRoom(state, "protection");
    say(lines, "You pay $100 for protection.");
    log(state, "money", "Bought protection for $100.");
    return;
  }
  if (item === "magazine") {
    if (!roomHas(state, "magazine")) return say(lines, "You don't see a magazine for sale.");
    state.money -= 100;
    takeFromRoom(state, "magazine");
    addInv(state, "magazine");
    say(lines, "You pay $100 for the magazine.");
    log(state, "money", "Bought the magazine for $100.");
    return;
  }
  say(lines, "You can't buy that here.");
}

function playSlots(state, lines) {
  if (state.room !== 13) return say(lines, "There are no slots here.");
  if (state.money < 100) return say(lines, "A pull costs $100.");
  const rand = mulberry32((state.seed + state.journal.length * 97 + state.money) >>> 0);
  const reel = () => 1 + Math.floor(rand() * 10);
  const a = reel(), b = reel(), c = reel();
  say(lines, `The reels stop on ${a} ${b} ${c}.`);
  if (a === b && b === c) {
    state.money += 1500;
    say(lines, "Three of a kind. You win $1500.");
  } else if (a === b || b === c || a === c) {
    state.money += 300;
    say(lines, "A pair. You win $300.");
  } else {
    state.money -= 100;
    say(lines, "No match. You lose $100.");
    if (state.money < 100) die(state, lines, "You are broke. The casino does not care.");
  }
  log(state, "gamble", `Slots left you with ${moneyText(state.money)}.`);
}

function cardValue(rank) {
  if (rank === 1) return 11;
  if (rank >= 10) return 10;
  return rank;
}

function cardName(rank) {
  if (rank === 1) return "ace";
  if (rank === 11) return "jack";
  if (rank === 12) return "queen";
  if (rank === 13) return "king";
  return String(rank);
}

function draw(state) {
  const rand = mulberry32((state.pending.deckSeed = (state.pending.deckSeed * 1664525 + 1013904223) >>> 0));
  return 1 + Math.floor(rand() * 13);
}

function handTotal(cards) {
  let total = cards.reduce((s, c) => s + cardValue(c), 0);
  let aces = cards.filter((c) => c === 1).length;
  while (total > 21 && aces) {
    total -= 10;
    aces--;
  }
  return total;
}

function startBlackjack(state, lines) {
  if (state.room !== 14) return say(lines, "You can play 21 only in the blackjack room.");
  state.pending = { type: "bet", deckSeed: (state.seed ^ Date.now?.() ?? state.seed) >>> 0 };
  // Date.now is fine in browser; tests can pass bets that still use seed if we avoid time.
  state.pending.deckSeed = (state.seed + state.journal.length * 13 + 7) >>> 0;
  say(lines, `You have ${moneyText(state.money)}. Bet in dollars, $100 steps.`);
}

function dealBlackjack(state, bet, lines) {
  if (bet % 100 !== 0 || bet < 100) {
    state.pending = { type: "bet", deckSeed: state.pending.deckSeed };
    return say(lines, "$100 increments only.");
  }
  if (bet > state.money) {
    state.pending = { type: "bet", deckSeed: state.pending.deckSeed };
    return say(lines, "You do not have that much.");
  }
  const pending = { type: "hit", bet, deckSeed: state.pending.deckSeed, player: [], dealer: [] };
  state.pending = pending;
  pending.player.push(draw(state), draw(state));
  pending.dealer.push(draw(state), draw(state));
  say(lines, `You hold ${pending.player.map(cardName).join(" and ")} (${handTotal(pending.player)}).`);
  say(lines, `The dealer shows ${cardName(pending.dealer[0])}.`);
  const playerBJ = pending.player.length === 2 && handTotal(pending.player) === 21;
  const dealerBJ = pending.dealer.length === 2 && handTotal(pending.dealer) === 21;
  if (playerBJ || dealerBJ || handTotal(pending.player) > 21) return settleBlackjack(state, lines, false);
  say(lines, "Hit or stand?");
}

function settleBlackjack(state, lines, stood) {
  const p = state.pending;
  if (stood) {
    while (handTotal(p.dealer) < 17) p.dealer.push(draw(state));
  }
  const pt = handTotal(p.player);
  const dt = handTotal(p.dealer);
  say(lines, `Your total ${pt}. Dealer ${p.dealer.map(cardName).join(", ")} (${dt}).`);
  const playerBJ = p.player.length === 2 && pt === 21;
  const dealerBJ = p.dealer.length === 2 && dt === 21;
  if (pt > 21) {
    state.money -= p.bet;
    say(lines, "Busted.");
  } else if (playerBJ && !dealerBJ) {
    state.money += p.bet * 5;
    say(lines, "Blackjack. The listing pays five times the bet.");
  } else if (dealerBJ && !playerBJ) {
    state.money -= p.bet;
    say(lines, "The dealer has blackjack.");
  } else if (dt > 21 || pt > dt) {
    state.money += p.bet;
    say(lines, "You win.");
  } else if (pt === dt) {
    state.money += 100;
    say(lines, "Tie. The house adds $100, as the listing does.");
  } else {
    state.money -= p.bet;
    say(lines, "You lose.");
  }
  state.pending = null;
  log(state, "gamble", `Blackjack left you with ${moneyText(state.money)}.`);
  if (state.money <= 0) die(state, lines, "You are out of money.");
}

function handlePending(state, input, lines) {
  const text = input.trim();
  const p = state.pending;
  if (p.type === "purgatory") {
    const n = Number(text);
    if (![1, 2, 3].includes(n)) {
      say(lines, "Choose 1, 2, or 3.");
      return;
    }
    const fate = p.map[n - 1];
    if (fate === "life") {
      state.dead = false;
      state.pending = null;
      say(lines, "The door opens on the same night, unharmed.");
      lookAround(state, lines, false);
      return;
    }
    if (fate === "hell") {
      state.pending = null;
      state.ended = true;
      say(lines, "That door ends the run.");
      return;
    }
    say(lines, "You are still here. Choose again.");
    return;
  }
  if (p.type === "password") {
    state.pending = null;
    if (text.toUpperCase().startsWith("BELL")) {
      state.flags.curtainOpen = true;
      state.patterns[3] = 4;
      say(lines, "The curtain pulls back. East is open.");
    } else say(lines, "Wrong.");
    return;
  }
  if (p.type === "channel") {
    const n = Number(text);
    if (n < 1 || n > 9) return say(lines, "Choose a channel from 1 to 9.");
    state.flags.tvOn = true;
    state.flags.distracted = n === TV_CHANNEL;
    if (n === TV_CHANNEL) {
      noteClue(state, "tv6");
      say(lines, CLUES.tv6);
    } else say(lines, `Channel ${n} is ordinary television. The doorman glances back at the stairs.`);
    state.pending = { type: "channelAgain" };
    say(lines, "Change the channel? Y or N.");
    return;
  }
  if (p.type === "channelAgain") {
    if (/^y/i.test(text)) {
      state.pending = { type: "channel" };
      say(lines, "Choose a channel (1-9).");
      return;
    }
    state.pending = null;
    say(lines, "You leave the television as it is.");
    return;
  }
  if (p.type === "taxi") {
    const dest = text.toLowerCase();
    const room = TAXI_DEST[dest] || TAXI_DEST[dest.slice(0, 4) === "casi" ? "casino" : dest.slice(0, 4) === "disc" ? "disco" : dest];
    state.pending = null;
    if (!room || room === state.room) return say(lines, "Name the bar, the casino, or the disco.");
    if (has(state, "wine")) {
      state.room = room;
      die(state, lines, "The cab ride with the wine ends in a crash.", true);
      return;
    }
    state.room = room;
    if (!state.visited.includes(room)) state.visited.push(room);
    say(lines, "The cab drops you off.");
    log(state, "move", `Taxi to ${ROOMS[room].role}.`);
    lookAround(state, lines, false);
    return;
  }
  if (p.type === "bet") {
    const bet = Number(text.replace(/[^0-9]/g, ""));
    if (!bet) return say(lines, "Bet in dollars.");
    dealBlackjack(state, bet, lines);
    return;
  }
  if (p.type === "hit") {
    if (/^h/i.test(text)) {
      state.pending.player.push(draw(state));
      say(lines, `You draw ${cardName(state.pending.player.at(-1))}. Total ${handTotal(state.pending.player)}.`);
      if (handTotal(state.pending.player) >= 21) settleBlackjack(state, lines, true);
      else say(lines, "Hit or stand?");
      return;
    }
    if (/^s/i.test(text) || /^n/i.test(text)) {
      settleBlackjack(state, lines, true);
      return;
    }
    say(lines, "Hit or stand?");
    return;
  }
  if (p.type === "quiz") {
    p.answers.push(text || "something");
    const prompts = [
      "What is her favorite name?",
      "Name a place you would like to take her.",
      "What do you like to do together?",
      "What is your favorite object?",
    ];
    if (p.answers.length < 4) {
      say(lines, prompts[p.answers.length]);
      return;
    }
    state.answers = p.answers.slice(0, 4);
    state.flags.questionnaireDone = true;
    state.flags.phoneRinging = true;
    state.pending = null;
    say(lines, "The voice hangs up. The porch phone may ring later.");
    log(state, "phone", "Answered the questionnaire.");
    return;
  }
  state.pending = null;
}

function noteTalk(state, id, playerText, fallback, locked) {
  const card = state.cast[id] || {};
  if (!Array.isArray(state.talkLog)) state.talkLog = [];
  const history = state.talkLog.filter((turn) => turn.id === id).slice(-6);
  state.lastTalk = {
    id,
    name: card.name || "Someone",
    age: card.age || 25,
    job: card.job || "",
    voice: card.voice || "",
    trust: state.trust[id] || 0,
    consent: state.consent[id] || "open",
    playerText: playerText || "",
    fallback,
    locked: !!locked,
    tone: state.tone,
    room: state.room,
    history,
  };
  state.talkLog.push({ id, player: playerText || "", line: fallback });
  if (state.talkLog.length > 24) state.talkLog.shift();
}

function sayTalk(state, lines, id, playerText, fallback, locked) {
  say(lines, fallback);
  noteTalk(state, id, playerText, fallback, locked);
}

function talk(state, who, text, lines) {
  const id = who || state.talkWith;
  if (!id || !personHere(state, id)) {
    state.talkWith = null;
    state.lastTalk = null;
    return say(lines, "They are not here.");
  }
  state.talkWith = id;
  const card = state.cast[id];
  const said = (text || "").trim();
  if (!said) {
    bumpTrust(state, id, 1);
    return sayTalk(state, lines, id, said, `${card.name} looks over. "Evening. I'm ${card.name}."`, false);
  }
  if (/\b(my name is|i'm|i am)\b/i.test(said) === false && said.toLowerCase().includes(card.name.toLowerCase())) {
    state.memories[id].usedName = true;
  }
  if (/\b(idiot|ugly|stupid)\b/i.test(said)) {
    bumpTrust(state, id, -1);
    state.memories[id].insults += 1;
    return sayTalk(state, lines, id, said, `${card.name} goes quiet. "Don't talk to me like that."`, true);
  }
  if (/\b(wine)\b/i.test(said) && id === "discoWoman") {
    state.memories[id].promises.push("wine");
  }
  if (/\b(yes|agree|please|shall we|come with me)\b/i.test(said) && ["upstairsWoman", "discoWoman", "jacuzziWoman"].includes(id)) {
    state.lastTalk = null;
    return tryEncounter(state, id, lines);
  }
  if (/\b(no|stop|leave me|not now)\b/i.test(said)) {
    state.talkWith = null;
    return sayTalk(state, lines, id, said, `${card.name} nods. You can leave it there.`, false);
  }
  bumpTrust(state, id, 1);
  if (id === "doorman" && /upstairs|stair/i.test(said)) {
    if (state.score === 0) return sayTalk(state, lines, id, said, `${card.name}: "A thousand dollars and you can go up. I'm not watching television for you."`, true);
    if (!state.flags.distracted) return sayTalk(state, lines, id, said, `${card.name}: "Not while I'm watching those stairs."`, true);
    return sayTalk(state, lines, id, said, `${card.name}: "Stairs are open. Don't make a scene."`, true);
  }
  if (id === "discoWoman") {
    return sayTalk(state, lines, id, said, `${card.name}: "If you want my company, be decent, and don't arrive empty-handed."`, false);
  }
  sayTalk(state, lines, id, said, `${card.name} answers in a ${card.voice} voice. "I'm listening."`, false);
}

function hint(state) {
  const f = state.flags;
  if (state.score === 0 && state.money < 1000) return "The first climb costs $1000. Win the fare back at the casino before you go upstairs.";
  if (!f.deskSearched) return "Open the desk in the hallway and search it. The newspaper is there.";
  if (!has(state, "remote") && !roomHas(state, "remote")) return "Buy whiskey in the bar and give it to the businessman in the hallway. He leaves the remote.";
  if (!f.graffitiSeen) return "Read the graffiti in the bathroom. The curtain password is written there.";
  if (state.score === 0) return "The first climb costs $1000. TV ON is refused while the score is still 0. Go up from the back room once you can pay.";
  if (!f.protectionWorn && !has(state, "protection")) return "Buy protection at the pharmacy before the upstairs visit can succeed.";
  if (!f.firstDone) return "Wear the protection, talk with the woman upstairs, and ask only if she is willing.";
  if (!f.ashtraySearched) return "Search the ashtray in the hotel hallway for the passcard.";
  if (f.giftCount < 3) return "At the disco, talk until she is willing, then give candy, flowers, and the ring.";
  if (!f.married) return "Marry her at the marriage center. It costs $3000.";
  if (!f.wineDelivered) return `Call ${LIQUOR_NUMBER} from the phone booth after the wedding. The radio on the honeymoon balcony carries that number.`;
  if (state.score < 2) return "Bring the wine to the suite, then ask only if she agrees.";
  if (state.flags.restrained) return "Cut the rope with the pocket knife.";
  if (!has(state, "knife") && !f.bumHelped) return "Give wine to the man on the residential street. The knife appears after his story.";
  if (!f.clerkGone) return "The pills are in the room beyond the ledge. You need the rope, the hammer from the garden, and a later climb past the doorman.";
  if (!f.appleGiven) return "Grow the apple in the garden: seeds, pitcher, water, then give the apple in the jacuzzi.";
  return "She has the apple. Ask her, and she can still refuse.";
}

function helpLines(state) {
  const lines = [
    "Directions: N S E W U D. LOOK, I, SCORE, TAKE, DROP, GIVE, EXAMINE, SEARCH, BUY, USE, WEAR.",
    "TALK TO someone, then type freely. YES asks; she can refuse. HINT, JOURNAL, SAVE, LOAD, UNDO, RESTART.",
    "HAIL TAXI, CALL, PLAY SLOTS, PLAY 21, PUSH BUTTON, TV ON, SHOW PASSCARD, CUT ROPE.",
  ];
  lines.push(`Here you can try: ${exitsNow(state).join(", ") || "no ordinary exit"}.`);
  return lines;
}

function journalText(state, page) {
  if (page === "people") {
    return Object.keys(PEOPLE).filter((id) => state.visited.some((r) => (START_PEOPLE[r] || []).includes(id)) || state.memories[id].gifts.length || state.trust[id] !== 1)
      .map((id) => `${displayPerson(state, id)} — ${PEOPLE[id].role}, age ${state.cast[id].age}, ${trustWord(state.trust[id])}. Refused: ${state.memories[id].refused.join(", ") || "nothing yet"}.`)
      .join("\n") || "You have not spoken with anyone yet.";
  }
  if (page === "facts") {
    const lines = [];
    if (state.seenClues.includes("graffiti")) lines.push(CLUES.graffiti);
    if (state.seenClues.includes("radio")) lines.push(CLUES.radio);
    if (state.seenClues.includes("phone")) lines.push(CLUES.phone);
    if (state.seenClues.includes("taxi")) lines.push(CLUES.taxi);
    if (state.seenClues.includes("passcard")) lines.push(CLUES.passcard);
    if (state.seenClues.includes("newspaper")) lines.push(CLUES.newspaper);
    if (state.seenClues.includes("magazine")) lines.push(CLUES.magazine);
    if (state.seenClues.includes("tv6")) lines.push(CLUES.tv6);
    return lines.join("\n") || "No locked clues recorded yet.";
  }
  if (page === "history") return state.journal.map((e) => e.text).join("\n");
  return [
    `Room: ${displayRoom(state)} (${ROOMS[state.room].role})`,
    `Exits: ${exitsNow(state).join(", ") || "by magic"}`,
    `People: ${presentPeople(state).map((id) => displayPerson(state, id)).join(", ") || "none"}`,
    `Inventory: ${state.inventory.map((id) => displayItem(state, id)).join(", ")}`,
    `Money: ${moneyText(state.money)}`,
    `Score: ${state.score} out of 3`,
    `Seed: ${state.seed}`,
  ].join("\n");
}

export function exportState(state) {
  const copy = clone(state);
  delete copy.undo;
  return copy;
}

export function importState(data) {
  const state = clone(data);
  state.undo = null;
  return state;
}

export function command(state, raw) {
  const lines = [];
  const input = String(raw || "").trim();
  state.lastTalk = null;
  if (!input) {
    say(lines, "Huh?");
    return lines;
  }
  if (state.ended && !/^restart$/i.test(input)) {
    say(lines, state.won ? "The night is over. RESTART begins another." : "The run has ended. RESTART begins another.");
    return lines;
  }
  if (state.pending) {
    handlePending(state, input, lines);
    return lines;
  }
  if (state.dead) {
    say(lines, "Choose a purgatory door.");
    return lines;
  }

  const before = exportState(state);
  const lower = input.toLowerCase();
  const words = lower.replace(/[.,!?]/g, " ").split(/\s+/).filter(Boolean);
  const verb = words[0];
  const rest = words.slice(1).join(" ");

  if (REMOVED_VERBS.has(verb) || REMOVED_VERBS.has(verb.slice(0, 4))) {
    say(lines, "That command is gone. People here can refuse, and an advance is not a way through a door.");
    state.undo = before;
    return lines;
  }

  if (DIRECTIONS[lower]) {
    go(state, DIRECTIONS[lower], lines);
  } else if (verb === "go" && DIRECTIONS[rest]) {
    go(state, DIRECTIONS[rest], lines);
  } else if (lower === "look" || lower === "l") {
    lookAround(state, lines, true);
  } else if (lower === "i" || lower === "inventory" || lower === "inv") {
    say(lines, `You are carrying: ${state.inventory.map((id) => displayItem(state, id)).join(", ") || "nothing"}.`);
  } else if (lower === "score") {
    say(lines, `Your score is ${state.score} out of 3.`);
  } else if (verb === "help") {
    helpLines(state).forEach((line) => say(lines, line));
  } else if (verb === "hint") {
    say(lines, hint(state));
  } else if (verb === "journal") {
    say(lines, journalText(state, rest || "now"));
  } else if (verb === "talk" || verb === "ask") {
    const target = rest.replace(/^to\s+/, "");
    const id = resolvePerson(target.split(" ")[0], state.cast, presentPeople(state))
      || resolvePerson(target, state.cast, presentPeople(state));
    if (verb === "ask" && !id && state.talkWith) talk(state, state.talkWith, rest, lines);
    else if (!id) say(lines, "Talk to whom?");
    else talk(state, id, target.split(" ").slice(1).join(" "), lines);
  } else if (verb === "take" || verb === "get" || verb === "grab") {
    const item = resolveItem(rest, state.aliases);
    if (!item || !ITEMS[item]?.portable) say(lines, "You can't take that.");
    else if (has(state, item)) say(lines, "You already have it.");
    else if (!roomHas(state, item)) say(lines, "You don't see it here.");
    else if (state.room === 24 && (item === "protection" || item === "magazine")) {
      die(state, lines, "The pharmacist calls you a shoplifter. The pharmacy does not forgive that.");
    } else if (!canCarry(state)) say(lines, "You are carrying too much.");
    else {
      takeFromRoom(state, item);
      addInv(state, item);
      say(lines, `Taken: ${displayItem(state, item)}.`);
      log(state, "take", `Took the ${ITEMS[item].name}.`);
    }
  } else if (verb === "drop" || verb === "leave") {
    const item = resolveItem(rest, state.aliases);
    if (!item || !has(state, item)) say(lines, "You don't have that.");
    else if (item === "wallet") say(lines, "You keep the wallet.");
    else {
      removeInv(state, item);
      putInRoom(state, item);
      if (item === "protection") state.flags.protectionWorn = false;
      if (item === "rope") state.flags.ropeUsed = false;
      say(lines, `Dropped: ${displayItem(state, item)}.`);
    }
  } else if (verb === "give" || verb === "offer") {
    const item = resolveItem(rest.replace(/\bto\b.*$/, "").trim(), state.aliases);
    if (!item || !has(state, item)) say(lines, "You don't have that.");
    else if (!gift(state, item, lines)) {
      removeInv(state, item);
      putInRoom(state, item);
      say(lines, `You set down the ${displayItem(state, item)}.`);
    }
  } else if (["examine", "exam", "search", "read", "look", "x"].includes(verb)) {
    if (!rest) lookAround(state, lines, true);
    else {
      const person = resolvePerson(rest, state.cast, presentPeople(state));
      if (person) say(lines, `${displayPerson(state, person)}, ${state.cast[person].age}, ${state.cast[person].job}.`);
      else examine(state, rest, lines);
    }
  } else if (verb === "open" || verb === "pull") {
    const item = resolveItem(rest, state.aliases);
    if (item === "desk" && state.room === 1) {
      state.flags.deskOpen = true;
      say(lines, "The drawer opens.");
    } else if (item === "closet" && state.room === 29) {
      state.flags.closetOpen = true;
      say(lines, "The closet opens.");
    } else if ((item === "door" || item === "passcard") && state.room === 23) {
      showPass(state, lines);
    } else say(lines, "That does not open.");
  } else if (verb === "show" && /pass/.test(rest)) {
    showPass(state, lines);
  } else if (verb === "buy" || verb === "order") {
    buy(state, rest, lines);
  } else if (verb === "wear" || verb === "use") {
    useItem(state, rest, lines);
  } else if (verb === "hail") {
    if (!TAXI_STREETS[state.room]) say(lines, "You are not on a taxi street.");
    else {
      state.pending = { type: "taxi" };
      say(lines, "A cab stops. Say bar, casino, or disco.");
    }
  } else if (verb === "play") {
    if (/slot/.test(rest)) playSlots(state, lines);
    else if (/21|blackjack|cards/.test(rest)) startBlackjack(state, lines);
    else say(lines, "Play slots or play 21.");
  } else if (verb === "push" || verb === "press") {
    pushButton(state, lines);
  } else if (verb === "tv" || (verb === "turn" && /tv|television/.test(rest))) {
    tvCommand(state, rest, lines);
  } else if (verb === "call" || verb === "dial") {
    callPhone(state, rest, lines);
  } else if (verb === "answer") {
    answerPhone(state, lines);
  } else if (verb === "listen") {
    if (!has(state, "radio")) say(lines, "Take the radio and hold it close.");
    else {
      state.flags.radioHeard = true;
      noteClue(state, "radio");
      say(lines, CLUES.radio);
    }
  } else if (verb === "climb") {
    if (/stool/.test(rest) && roomHas(state, "stool") && state.room === 27) {
      state.flags.stoolClimbed = true;
      say(lines, "You climb the stool. The cabinet is in reach.");
    } else say(lines, "Climb what?");
  } else if (verb === "enter") {
    if (/bush/.test(rest) && state.room === 15 && state.flags.bushesKnown) {
      state.room = 28;
      if (!state.visited.includes(28)) state.visited.push(28);
      say(lines, "You push into the bushes. The entrance closes behind you.");
      lookAround(state, lines, false);
    } else if (/door|disco/.test(rest)) go(state, "west", lines);
    else say(lines, "Enter what?");
  } else if (verb === "break" || verb === "smash") {
    if (state.room !== 8) say(lines, "There is no window to break here.");
    else if (!has(state, "hammer")) say(lines, "You need the hammer.");
    else {
      state.flags.windowBroken = true;
      state.patterns[8] = 8;
      say(lines, "The window smashes. South is open.");
    }
  } else if (verb === "cut") {
    cutRope(state, lines);
  } else if (verb === "marry") {
    marry(state, lines);
  } else if (verb === "dance") {
    if (state.room === 21 && personHere(state, "discoWoman")) {
      bumpTrust(state, "discoWoman", 1);
      say(lines, `${displayPerson(state, "discoWoman")} dances one song, then steps back.`);
    } else say(lines, "You dance by yourself.");
  } else if (verb === "flush") {
    if (state.room === 2) die(state, lines, "The toilet overflows. The room fills with sewage.");
    else say(lines, "There is nothing here to flush.");
  } else if (verb === "eat") {
    eat(state, rest, lines);
  } else if (verb === "drink") {
    drink(state, rest, lines);
  } else if (verb === "water") {
    if (state.room === 27 && /\bon\b/.test(rest)) {
      state.flags.waterOn = true;
      say(lines, "The water is on.");
    } else if (state.room === 27 && /\boff\b/.test(rest)) {
      state.flags.waterOn = false;
      say(lines, "The water is off.");
    } else say(lines, "The sink controls are in the kitchen.");
  } else if (verb === "fill") {
    if (!has(state, "pitcher")) say(lines, "You need the pitcher.");
    else if (state.room !== 27 || !state.flags.waterOn) say(lines, "Find a working sink with the water on.");
    else {
      state.flags.pitcherFull = true;
      say(lines, "The pitcher is full.");
    }
  } else if (verb === "pour" || (verb === "water" && /seed/.test(rest))) {
    pour(state, lines);
  } else if (verb === "inflate") {
    if (!has(state, "doll")) say(lines, "You are not holding the doll.");
    else {
      state.flags.dollInflated = true;
      say(lines, "The doll inflates.");
    }
  } else if (verb === "smoke") {
    if (/plant/.test(rest)) die(state, lines, "A heavy hand stops you. Smoking the plant was a mistake.");
    else say(lines, "You have nothing like that to smoke.");
  } else if (verb === "jump") {
    if (state.room === 8) die(state, lines, "You jump from the ledge.");
    else say(lines, "You hop in place.");
  } else if (verb === "yes") {
    const id = state.talkWith || presentPeople(state).find((p) => ["upstairsWoman", "discoWoman", "jacuzziWoman"].includes(p));
    if (!id) say(lines, "Yes to what?");
    else tryEncounter(state, id, lines);
  } else if (verb === "save") {
    say(lines, "SAVE_NOW");
  } else if (verb === "load") {
    say(lines, "LOAD_NOW");
  } else if (verb === "undo") {
    say(lines, "UNDO_NOW");
  } else if (verb === "restart") {
    say(lines, "RESTART_NOW");
  } else if (verb === "quit") {
    say(lines, "The night can wait. Close the page, or RESTART.");
  } else if (lower === "xyzzy") {
    say(lines, "Nice try. Wrong game.");
  } else if (state.talkWith) {
    talk(state, state.talkWith, input, lines);
  } else {
    say(lines, "I don't know how to do that.");
  }

  state.lastCommand = input;
  if (!["SAVE_NOW", "LOAD_NOW", "UNDO_NOW", "RESTART_NOW"].includes(lines[0])) state.undo = before;
  return lines;
}

function showPass(state, lines) {
  if (state.room !== 23) return say(lines, "There is no disco door here.");
  if (!has(state, "passcard")) return say(lines, "A voice asks for a passcard. You do not have one.");
  state.flags.discoDoorOpen = true;
  state.patterns[23] = 15;
  say(lines, "You show the passcard. The door opens west.");
}

function pushButton(state, lines) {
  if (state.room === 3) {
    state.pending = { type: "password" };
    say(lines, "A voice asks for the password.");
    return;
  }
  if (state.room === 19) {
    if (!state.flags.clerkGone) return say(lines, `${displayPerson(state, "clerk")} says you can't go there.`);
    state.room = 25;
    say(lines, "The elevator takes you to the penthouse foyer.");
    lookAround(state, lines, false);
    return;
  }
  if (state.room === 25) {
    state.room = 19;
    say(lines, "The elevator returns you to the desk.");
    lookAround(state, lines, false);
    return;
  }
  say(lines, "There is no button here.");
}

function tvCommand(state, rest, lines) {
  if (!has(state, "remote")) return say(lines, "You need the remote control.");
  if (state.room !== 5) return say(lines, "There is no television here.");
  if (/\boff\b/.test(rest)) {
    state.flags.tvOn = false;
    state.flags.distracted = false;
    return say(lines, "The television is off.");
  }
  if (state.score === 0) return say(lines, `${displayPerson(state, "doorman")} will not let you turn it on yet.`);
  state.pending = { type: "channel" };
  say(lines, "The television comes on. Choose a channel (1-9).");
}

function callPhone(state, rest, lines) {
  if (state.room === 30) return say(lines, "This phone only takes incoming calls.");
  if (state.room !== 20) return say(lines, "There is no phone here.");
  const number = rest.replace(/[^\d-]/g, "");
  if (number === DATE_NUMBER && !state.flags.questionnaireDone) {
    state.pending = { type: "quiz", answers: [] };
    say(lines, "A voice asks a few short questions. What is her favorite name?");
    return;
  }
  if (number === AUTHOR_NUMBER) return say(lines, "A recorded voice says the author is not taking calls.");
  if (number === LIQUOR_NUMBER) {
    if (!state.flags.married) return say(lines, "Somebody answers and hangs up.");
    state.flags.wineDelivered = true;
    putInRoom(state, "wine", 16);
    say(lines, "A voice says wine for the newlyweds is on the way. It will be waiting in the suite.");
    log(state, "phone", "Ordered wine for the suite.");
    return;
  }
  say(lines, "Nobody answers.");
}

function answerPhone(state, lines) {
  if (!state.flags.phoneRinging || state.room !== 30) return say(lines, "It is not ringing.");
  state.flags.phoneRinging = false;
  const [a, b, c, d] = state.answers;
  say(lines, `A caller named ${a || "someone"} chats, mentions ${b || "a plan"}, ${c || "an evening"}, and asks you to bring ${d || "yourself"}. Then she hangs up.`);
}

function useItem(state, rest, lines) {
  const item = resolveItem(rest, state.aliases);
  if (item === "protection") {
    if (!has(state, "protection")) return say(lines, "You don't have it.");
    state.flags.protectionWorn = true;
    return say(lines, "You put on the protection.");
  }
  if (item === "rope") {
    if (!has(state, "rope")) return say(lines, "You don't have the rope.");
    if (state.room !== 7 && state.room !== 10) return say(lines, "This is not the place for the rope.");
    state.flags.ropeUsed = true;
    return say(lines, "You secure the rope.");
  }
  if (item === "passcard") return showPass(state, lines);
  if (item === "knife") return cutRope(state, lines);
  if (item === "toilet" || rest === "toilet") return say(lines, "Relief, of a sort.");
  say(lines, "You can't use that that way.");
}

function cutRope(state, lines) {
  if (!has(state, "knife")) return say(lines, "You need the pocket knife.");
  if (!state.flags.restrained) return say(lines, "You are not tied up.");
  state.flags.restrained = false;
  say(lines, "The knife cuts the rope. You are free.");
  log(state, "flag", "Cut free.");
}

function marry(state, lines) {
  if (state.room !== 12) return say(lines, "The marriage center is the place for that.");
  if (!state.flags.agreedDisco || !personHere(state, "discoWoman")) return say(lines, "She is not here to marry.");
  if ((state.trust.discoWoman || 0) < 2) return say(lines, `${displayPerson(state, "discoWoman")} says she is not ready.`);
  if (state.money < 3000) return say(lines, "The wedding needs $3000: $1000 for the officiant and $2000 for the suite.");
  state.money -= 3000;
  state.flags.married = true;
  movePerson(state, "discoWoman", 16);
  say(lines, "The officiant takes $1000. She takes $2000 and says she will meet you in the honeymoon suite.");
  log(state, "money", "Married. Paid $3000.");
}

function eat(state, rest, lines) {
  const item = resolveItem(rest, state.aliases);
  if (item === "pills") {
    if (!has(state, "pills") && !roomHas(state, "pills")) return say(lines, "You don't have the pills.");
    die(state, lines, "The pills are not food. The dose drops you.");
    return;
  }
  if (item === "mushroom") {
    if (!has(state, "mushroom") && !roomHas(state, "mushroom")) return say(lines, "You don't see a mushroom.");
    if (roomHas(state, "mushroom")) takeFromRoom(state, "mushroom");
    else removeInv(state, "mushroom");
    const rand = mulberry32((state.seed + 99) >>> 0);
    state.room = 1 + Math.floor(rand() * 3);
    say(lines, "The mushroom throws the room sideways. You are somewhere else.");
    lookAround(state, lines, false);
    return;
  }
  if (item === "apple") return say(lines, "You are not hungry. Someone else may want it.");
  say(lines, "That is not worth eating.");
}

function drink(state, rest, lines) {
  const item = resolveItem(rest, state.aliases);
  if (item === "beer" && has(state, "beer")) return say(lines, "The beer is better than it looks.");
  if (item === "whiskey") return say(lines, "This is for someone else.");
  if (item === "wine") return say(lines, "Sour, and still useful unopened.");
  say(lines, "You can't drink that.");
}

function pour(state, lines) {
  if (!has(state, "pitcher") || !state.flags.pitcherFull) return say(lines, "The pitcher is empty or missing.");
  state.flags.pitcherFull = false;
  if (state.room === 28 && roomHas(state, "seeds")) {
    takeFromRoom(state, "seeds");
    putInRoom(state, "tree");
    return say(lines, "A tree sprouts.");
  }
  say(lines, "The water soaks into the ground.");
}

export function applyGeneratedRoom(state, room, text) {
  if (text && text.trim()) state.roomText[room] = text.trim();
}

export function snapshotTalk(state) {
  if (!state.lastTalk) return null;
  return { ...state.lastTalk, history: [...(state.lastTalk.history || [])] };
}

export function snapshotView(state) {
  return {
    room: state.room,
    roomName: displayRoom(state),
    role: ROOMS[state.room].role,
    exits: exitsNow(state),
    items: [...(state.roomItems[state.room] || [])],
    people: presentPeople(state).map((id) => ({ id, name: displayPerson(state, id), age: state.cast[id].age })),
    inventory: [...state.inventory],
    money: state.money,
    score: state.score,
    seed: state.seed,
    tone: state.tone,
    generation: state.generation,
    pictures: state.pictures,
    ended: state.ended,
    description: roomDescription(state.room, state.roomText[state.room]),
  };
}
