import { spawn } from "node:child_process";
import { createGame, command, snapshotTalk } from "../public/js/engine.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const repo = path.join(root, "..");

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function run(state, text) {
  return command(state, text).join("\n");
}

const defaults = createGame({ seed: 1981 });
assert(defaults.pictures === true, "pictures start on");

const talk = createGame({ seed: 1981, generation: true });
const greeting = run(talk, "TALK TO BARTENDER");
assert(/Ruth looks over/.test(greeting), "talk fallback stays authored");
assert(snapshotTalk(talk)?.fallback.includes("Ruth"), "engine records the talk fallback");
const reply = run(talk, "Hello");
assert(/I'm listening/.test(reply), "ordinary talk keeps the authored fallback");
assert(talk.money === 1000 && talk.score === 0 && talk.room === 3, "talk does not change money, score, or room");
assert(snapshotTalk(talk)?.history?.length >= 1, "talk keeps a short history for the next reply");
const insult = run(talk, "you are stupid");
assert(/Don't talk to me like that/.test(insult), "refusal stays an engine line");
assert(snapshotTalk(talk)?.locked, "insult refusal is locked against rewrite");

const clientFiles = ["public/js/narrator.js", "public/js/ui.js", "public/index.html"];
for (const file of clientFiles) {
  const text = fs.readFileSync(path.join(repo, file), "utf8");
  assert(!/pollinations/i.test(text), `${file} no longer calls Pollinations`);
  assert(!/XAI_API_KEY\s*[:=]\s*['\"][^'\"]+/.test(text), `${file} does not embed an API key`);
  assert(!/Bearer\s+[A-Za-z0-9]/.test(text), `${file} does not embed a bearer token`);
}

const port = 18765;
const child = spawn(process.execPath, ["server.mjs"], {
  cwd: repo,
  env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", XAI_API_KEY: "" },
  stdio: ["ignore", "pipe", "pipe"],
});

function waitForServer() {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("server did not start")), 5000);
    child.stdout.on("data", (chunk) => {
      if (String(chunk).includes(String(port))) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`server exited ${code}`));
    });
  });
}

try {
  await waitForServer();
  const status = await fetch(`http://127.0.0.1:${port}/api/generation`).then((res) => res.json());
  assert(status.available === false, "missing XAI_API_KEY reports Grok unavailable");
  assert(status.provider === "grok", "status names Grok");
  const room = await fetch(`http://127.0.0.1:${port}/api/room`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ view: { role: "bar", description: "A tired bar." } }),
  });
  assert(room.status === 503, "room generation fails closed without a key");
  const picture = await fetch(`http://127.0.0.1:${port}/api/picture`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ view: { role: "bar", description: "A tired bar." } }),
  });
  assert(picture.status === 503, "picture generation is still attempted without a key");
  const page = await fetch(`http://127.0.0.1:${port}/`).then((res) => res.text());
  assert(page.includes("Softporn Adventure"), "server still serves the remake");
  assert(page.includes("Pictures for every room"), "pictures stay on");
  const hidden = await fetch(`http://127.0.0.1:${port}/.git/config`);
  assert(hidden.status === 404, "server does not expose git metadata");
  console.log("generation tests passed");
} finally {
  child.kill("SIGTERM");
}

const lockedPort = 18766;
const locked = spawn(process.execPath, ["server.mjs"], {
  cwd: repo,
  env: { ...process.env, PORT: String(lockedPort), HOST: "127.0.0.1", XAI_API_KEY: "", CURSOR_APP_ID: "app_test" },
  stdio: ["ignore", "pipe", "pipe"],
});

function waitForLocked() {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("locked server did not start")), 5000);
    locked.stdout.on("data", (chunk) => {
      if (String(chunk).includes(String(lockedPort))) {
        clearTimeout(timer);
        resolve();
      }
    });
    locked.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`locked server exited ${code}`));
    });
  });
}

try {
  await waitForLocked();
  const denied = await fetch(`http://127.0.0.1:${lockedPort}/api/picture`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ view: { role: "bar", description: "A tired bar." } }),
  });
  assert(denied.status === 401, "picture generation refuses a caller with no signed-in viewer");
  const statusDenied = await fetch(`http://127.0.0.1:${lockedPort}/api/generation`);
  assert(statusDenied.status === 401, "generation status refuses a caller with no signed-in viewer");
  console.log("generation auth tests passed");
} finally {
  locked.kill("SIGTERM");
}
