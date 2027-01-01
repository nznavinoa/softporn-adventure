import { createGame, command, exportState, importState, snapshotView, snapshotTalk, applyGeneratedRoom } from "./engine.js";
import { generateRoom, generateTalk, generatePicture, generationStatus } from "./narrator.js";
import { randomSeed } from "./rng.js";

const SAVE_KEY = "softporn-adventure-save";
const $ = (id) => document.getElementById(id);

let state = null;
let ageOk = false;
let grokReady = false;
let pictureSeq = 0;
let pictureRoom = null;
const pictures = new Map();

function print(lines) {
  const log = $("log");
  for (const line of lines) {
    if (line === "SAVE_NOW") {
      localStorage.setItem(SAVE_KEY, JSON.stringify(exportState(state)));
      log.textContent += "\nSaved in this browser.";
      continue;
    }
    if (line === "LOAD_NOW") {
      loadSave();
      continue;
    }
    if (line === "UNDO_NOW") {
      if (!state.undo) log.textContent += "\nNothing to undo.";
      else {
        state = importState(state.undo);
        pictureRoom = null;
        log.textContent += "\nThe last command is undone.";
      }
      continue;
    }
    if (line === "RESTART_NOW") {
      startRun();
      return;
    }
    log.textContent += `\n${line}`;
  }
  log.scrollTop = log.scrollHeight;
  renderMeta();
  refreshPicture();
}

function generationLabel() {
  if (!state) return "off";
  if (!state.generation) return "off";
  return grokReady ? "on, Grok" : "on, fallback";
}

function renderMeta() {
  if (!state) return;
  const view = snapshotView(state);
  $("status").textContent = `${view.roomName} · ${view.money === 0 ? "$0" : "$" + view.money} · score ${view.score}/3 · seed ${view.seed}`;
  $("help").textContent = `Exits: ${view.exits.join(", ") || "by magic"}. Generation ${generationLabel()}. Pictures on. Tone ${state.tone}.`;
}

async function refreshPicture(force = false) {
  const img = $("picture");
  const ph = $("placeholder");
  if (!state) return;
  state.pictures = true;
  const view = snapshotView(state);
  const cacheKey = `${state.seed}:${state.room}`;
  if (!force && pictureRoom === state.room && pictures.has(cacheKey)) {
    img.src = pictures.get(cacheKey);
    img.classList.remove("hidden");
    ph.classList.add("hidden");
    img.alt = `Picture of the ${view.role}`;
    return;
  }
  if (!force && pictureRoom === state.room && ph.dataset.drawing === "1") return;
  pictureRoom = state.room;
  const seq = ++pictureSeq;
  ph.dataset.drawing = "1";
  ph.dataset.room = String(state.room);
  ph.textContent = "Drawing the room…";
  img.classList.add("hidden");
  ph.classList.remove("hidden");
  const url = await generatePicture(view);
  if (seq !== pictureSeq || !state) return;
  ph.dataset.drawing = "0";
  if (!url) {
    pictures.delete(cacheKey);
    img.classList.add("hidden");
    ph.classList.remove("hidden");
    ph.textContent = "No picture. The text game continues.";
    return;
  }
  pictures.set(cacheKey, url);
  img.onload = () => {
    if (seq !== pictureSeq) return;
    img.classList.remove("hidden");
    ph.classList.add("hidden");
  };
  img.onerror = () => {
    if (seq !== pictureSeq) return;
    pictures.delete(cacheKey);
    img.classList.add("hidden");
    ph.classList.remove("hidden");
    ph.textContent = "No picture. The text game continues.";
  };
  img.src = url;
  img.alt = `Picture of the ${view.role}`;
}

async function maybeGenerate(room) {
  if (!state?.generation || state.roomText[room]) return;
  const view = snapshotView(state);
  const text = await generateRoom(view);
  if (text && state.generation) {
    applyGeneratedRoom(state, room, text);
    print([text]);
  }
}

async function maybeTalk(lines) {
  const talk = snapshotTalk(state);
  if (!state?.generation || !talk || talk.locked) return lines;
  const text = await generateTalk(talk, snapshotView(state));
  if (!text) return lines;
  const next = [...lines];
  const index = next.lastIndexOf(talk.fallback);
  if (index >= 0) next[index] = text;
  else next.push(text);
  return next;
}

async function startRun() {
  const seedField = $("seed").value.trim();
  const seed = seedField ? Number(seedField) >>> 0 : randomSeed();
  $("seed").value = String(seed);
  pictures.clear();
  pictureRoom = null;
  grokReady = (await generationStatus()).available;
  $("pictures").checked = true;
  state = createGame({
    seed,
    tone: $("tone").value,
    classicNames: $("classic").checked,
    generation: $("generation").checked,
    pictures: true,
  });
  $("log").textContent = "Softporn Adventure. The engine keeps the 1981 rules. Type HELP.";
  print(command(state, "LOOK"));
  maybeGenerate(state.room);
  $("command").focus();
}

function loadSave() {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) {
    $("log").textContent += "\nNo save in this browser.";
    return;
  }
  state = importState(JSON.parse(raw));
  state.pictures = true;
  $("generation").checked = !!state.generation;
  $("pictures").checked = true;
  $("tone").value = state.tone || "suggestive";
  pictureRoom = null;
  print(["Loaded the saved night.", ...command(state, "LOOK")]);
}

async function submit(text) {
  if (!state) return;
  $("log").textContent += `\n> ${text}`;
  const roomBefore = state.room;
  const lines = await maybeTalk(command(state, text));
  print(lines);
  if (state && state.room !== roomBefore) maybeGenerate(state.room);
}

function confirmAge() {
  if (!$("adult").checked) {
    $("gate-msg").textContent = "This game is only for adults.";
    return;
  }
  ageOk = true;
  $("gate").classList.add("hidden");
  $("app").classList.remove("hidden");
  startRun();
}

window.addEventListener("DOMContentLoaded", () => {
  $("generation").checked = true;
  $("pictures").checked = true;
  $("enter").addEventListener("click", confirmAge);
  $("restart").addEventListener("click", () => ageOk && startRun());
  $("save").addEventListener("click", () => state && submit("SAVE"));
  $("load").addEventListener("click", () => loadSave());
  $("undo").addEventListener("click", () => state && submit("UNDO"));
  $("hint").addEventListener("click", () => state && submit("HINT"));
  $("journal-now").addEventListener("click", () => {
    $("journal").textContent = state ? command(state, "JOURNAL NOW").join("\n") : "";
  });
  $("journal-people").addEventListener("click", () => {
    $("journal").textContent = state ? command(state, "JOURNAL PEOPLE").join("\n") : "";
  });
  $("journal-facts").addEventListener("click", () => {
    $("journal").textContent = state ? command(state, "JOURNAL FACTS").join("\n") : "";
  });
  $("journal-history").addEventListener("click", () => {
    $("journal").textContent = state ? command(state, "JOURNAL HISTORY").join("\n") : "";
  });
  $("contrast").addEventListener("change", (e) => document.body.classList.toggle("contrast", e.target.checked));
  $("generation").addEventListener("change", () => {
    if (state) state.generation = $("generation").checked;
    renderMeta();
  });
  $("pictures").addEventListener("change", () => {
    $("pictures").checked = true;
    if (state) state.pictures = true;
    refreshPicture(true);
  });
  $("tone").addEventListener("change", () => {
    if (!state) return;
    const order = ["closed", "suggestive", "adult"];
    const next = $("tone").value;
    if (order.indexOf(next) > order.indexOf(state.tone) && !confirm("Raise the tone setting?")) {
      $("tone").value = state.tone;
      return;
    }
    state.tone = next;
  });
  $("delete-save").addEventListener("click", () => {
    localStorage.removeItem(SAVE_KEY);
    $("log").textContent += "\nLocal save deleted.";
  });
  $("form").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = $("command").value;
    $("command").value = "";
    submit(text);
  });
});
