import { createGame, command } from "../public/js/engine.js";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const g = createGame({ seed: 42, generation: false });

function step(text) {
  const out = command(g, text).join("\n");
  if (g.pending?.type === "purgatory") {
    for (const n of ["1", "2", "3", "1", "2", "3"]) {
      if (!g.dead) break;
      command(g, n);
    }
  }
  if (/don't|can't|not here|Wrong|need/i.test(out) && process.env.TRACE) console.log(text, out);
  return out;
}

function earn(min) {
  g.room = 13;
  let guard = 0;
  while (g.money < min && guard++ < 80) step("PLAY SLOTS");
  assert(g.money >= min, `could not earn ${min}, have ${g.money}`);
}

// The climb spends the starting $1000, so the fare has to be won first.
step("N");
step("HAIL TAXI");
step("CASINO");
earn(2500);
step("W");
step("HAIL TAXI");
step("BAR");
step("S");

// First climb while the starting $1000 is still intact.
step("PUSH BUTTON");
step("BELLYBUTTON");
step("E");
step("U");
assert(g.room === 9 && g.money >= 0, "first climb");
assert(g.journal.some((e) => e.text.includes("Paid $1000")), "climb charged $1000");
step("TAKE CANDY");
step("N");
assert(g.room === 9, "bedroom north stays shut before the first score");
step("D");
step("W");
step("N");
earn(2000);

step("W");
step("HAIL TAXI");
step("BAR");
assert(g.room === 4, "taxi returns to the bar street");
step("S");
step("W");
step("TAKE FLOWERS");
step("N");
step("LOOK BASIN");
step("TAKE RING");
step("LOOK GRAFFITI");
step("S");
step("E");
step("BUY WHISKEY");
step("TAKE WHISKEY");
step("GIVE WHISKEY");
step("TAKE REMOTE");

g.room = 24;
step("BUY PROTECTION");
assert(g.inventory.includes("protection"), "protection bought");

g.room = 3;
step("PUSH BUTTON");
step("BELLYBUTTON");
step("E");
step("U");
assert(g.room === 9, "second climb while score is still 0");
step("WEAR PROTECTION");
step("TALK TO MARISOL");
step("Hello.");
step("YES");
assert(g.score === 1, `first score, got ${g.score}; room ${g.room}`);

step("N");
step("D");
step("W");
earn(4000);

g.room = 15;
step("LOOK PLANT");
step("ENTER BUSHES");
step("TAKE HAMMER");
step("TAKE STOOL");
step("EAT MUSHROOM");

g.room = 9;
g.score = 1;
step("N");
if (!g.inventory.includes("rope")) {
  // Rope appears after the suite. For the ledge, the later path uses it.
}
g.room = 17;
step("DROP HAMMER");
step("DROP STOOL");
step("SEARCH ASHTRAY");
step("TAKE PASSCARD");
assert(g.inventory.includes("passcard"), `passcard, carrying ${g.inventory.join(",")}`);

g.room = 23;
step("SHOW PASSCARD");
step("W");
assert(g.room === 21, "disco");
step("TALK TO ELENA");
step("You seem kind.");
step("GIVE CANDY");
step("GIVE FLOWERS");
step("GIVE RING");
assert(g.flags.agreedDisco, "gifts");

g.room = 12;
earn(3000);
g.room = 12;
step("MARRY ELENA");
assert(g.flags.married, "married");

g.room = 18;
step("TAKE RADIO");
step("LISTEN RADIO");
g.room = 20;
step("CALL 555-0987");
assert(g.flags.wineDelivered, "wine delivered to suite");

g.room = 21;
step("BUY WINE");
step("TAKE WINE");
g.room = 22;
step("GIVE WINE");
step("TAKE KNIFE");
assert(g.inventory.includes("knife"), "knife");

g.room = 16;
step("TALK TO ELENA");
step("YES");
assert(g.score === 2 && g.flags.restrained, "suite");
step("CUT ROPE");
step("TAKE ROPE");

// Pills: rope, ledge, hammer.
g.room = 17;
step("DROP RADIO");
step("DROP WINE");
step("DROP PASSCARD");
step("DROP REMOTE");
step("TAKE HAMMER");
g.room = 10;
step("USE ROPE");
step("W");
assert(g.room === 8, "ledge");
step("BREAK WINDOW");
step("S");
step("TAKE PILLS");
assert(g.inventory.includes("pills"), `pills, carrying ${g.inventory.join(",")}`);
step("N");
step("E");
step("S");
step("D");

g.room = 17;
step("DROP HAMMER");
step("TAKE STOOL");
g.room = 19;
step("GIVE PILLS");
step("PUSH BUTTON");
assert(g.room === 25, "penthouse foyer");
step("E");
step("DROP STOOL");
step("CLIMB STOOL");
step("LOOK CABINET");
step("TAKE PITCHER");
step("WATER ON");
step("FILL PITCHER");

g.room = 6;
step("LOOK GARBAGE");
step("LOOK CORE");
step("TAKE SEEDS");
g.room = 15;
step("LOOK PLANT");
step("ENTER BUSHES");
step("DROP SEEDS");
step("POUR PITCHER");
step("LOOK TREE");
step("TAKE APPLE");
assert(g.inventory.includes("apple"), "apple");
step("EAT MUSHROOM");

g.room = 26;
step("GIVE APPLE");
step("TALK TO PRIYA");
step("YES");
assert(g.won && g.score === 3, "ending");
console.log("win path passed");
