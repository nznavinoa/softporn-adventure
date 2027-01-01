import { createGame, command } from "../public/js/engine.js";

function run(state, text) {
  return command(state, text).join("\n");
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const walk = createGame({ seed: 1981, generation: false });
assert(walk.room === 3, "start in the bar");
assert(walk.money === 1000, "start with $1000");
assert(walk.score === 0, "score starts at 0");
assert(run(walk, "SCORE").includes("0 out of 3"), "score phrase");

run(walk, "N");
assert(walk.room === 4, "bar north is the street");
run(walk, "S");
run(walk, "W");
assert(walk.room === 1, "bar west is the hallway");
run(walk, "TAKE FLOWERS");
assert(walk.inventory.includes("flowers"), "took the flowers");

const climb = createGame({ seed: 1981, generation: false });
run(climb, "PUSH BUTTON");
run(climb, "BELLYBUTTON");
run(climb, "E");
assert(climb.room === 5, "curtain opens east into the back room");
const unpaidTv = run(climb, "TV ON");
assert(/remote/i.test(unpaidTv), "television needs the remote");
const first = run(climb, "U");
assert(climb.room === 9, "first climb succeeds with $1000 and no television");
assert(climb.money === 0, "first climb takes $1000");
assert(/takes \$1000/i.test(first), "fee is announced");
run(climb, "D");
climb.money = 1000;
run(climb, "U");
assert(climb.room === 9, "while the score is 0 the climb charges again and ignores the television");

const later = createGame({ seed: 3, generation: false });
later.score = 1;
later.room = 5;
later.patterns[3] = 4;
const blocked = run(later, "U");
assert(later.room === 5, "after the first score the stairs stay shut");
assert(/watching the stairs/i.test(blocked), "doorman refuses without channel 6");

const remote = createGame({ seed: 4, generation: false });
run(remote, "BUY WHISKEY");
run(remote, "TAKE WHISKEY");
run(remote, "W");
run(remote, "GIVE WHISKEY");
run(remote, "TAKE REMOTE");
assert(remote.inventory.includes("remote"), "businessman leaves the remote");
run(remote, "E");
run(remote, "PUSH BUTTON");
run(remote, "BELLYBUTTON");
run(remote, "E");
const locked = run(remote, "TV ON");
assert(/will not let you turn it on/i.test(locked), "TV ON refused while score is 0");
remote.score = 1;
run(remote, "TV ON");
run(remote, "6");
run(remote, "N");
assert(remote.flags.distracted, "channel 6 sets the distraction");
run(remote, "U");
assert(remote.room === 9, "distracted doorman allows the later climb");

const gate = createGame({ seed: 7, generation: false });
run(gate, "N");
run(gate, "HAIL TAXI");
run(gate, "DISCO");
assert(gate.room === 22, "taxi reaches the disco street");
run(gate, "N");
assert(gate.room === 23, "disco entrance");
const door = run(gate, "W");
assert(gate.room === 23, "disco door stays shut");
assert(/can't go that way|closed|passcard/i.test(door), "puzzle gate refuses without the passcard");
assert(/do not have/i.test(run(gate, "OPEN DOOR")), "opening without the passcard fails");
assert(/command is gone/i.test(run(gate, "RAPE")), "removed verb is refused");

const brokeCheck = createGame({ seed: 11 });
assert(brokeCheck.generation === false, "fallback run starts with generation off");
assert(brokeCheck.pictures === true, "pictures start on");

console.log("engine tests passed");
