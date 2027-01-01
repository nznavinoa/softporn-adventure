import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getIdentity } from "./cursor/identity.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");
const PORT = Number(process.env.PORT || 8765);
const HOST = process.env.HOST || (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
const TEXT_MODEL = process.env.XAI_TEXT_MODEL || "grok-4.6";
const IMAGE_MODEL = process.env.XAI_IMAGE_MODEL || "grok-imagine-image-2.0";
const API_BASES = [
  process.env.XAI_API_BASE,
  "https://api.x.ai/v1",
  "https://api.grok.com/v1",
].filter(Boolean);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
};

const hits = new Map();
let inflight = 0;

function apiKey() {
  const key = String(process.env.XAI_API_KEY || "").trim();
  return key || "";
}

function send(res, status, body, headers = {}) {
  const payload = typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, {
    "Cache-Control": "no-store",
    ...headers,
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function sendJson(res, status, body) {
  send(res, status, body, { "Content-Type": "application/json; charset=utf-8" });
}

function clientIp(req) {
  return req.socket.remoteAddress || "local";
}

function allow(req) {
  const now = Date.now();
  const key = clientIp(req);
  const windowHits = (hits.get(key) || []).filter((t) => now - t < 60_000);
  if (windowHits.length >= 60) return false;
  windowHits.push(now);
  hits.set(key, windowHits);
  return inflight < 6;
}

async function readBody(req, limit = 8000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error("too large");
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function clip(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function safeView(view = {}) {
  const people = Array.isArray(view.people) ? view.people.slice(0, 8) : [];
  return {
    room: Number(view.room) || 0,
    role: clip(view.role, 40),
    items: (Array.isArray(view.items) ? view.items : []).slice(0, 12).map((item) => clip(item, 32)),
    people: people.map((p) => ({ name: clip(p?.name, 40), age: Math.max(25, Number(p?.age) || 25) })),
    tone: ["closed", "suggestive", "adult"].includes(view.tone) ? view.tone : "suggestive",
    description: clip(view.description, 400),
  };
}

function toneRule(tone) {
  if (tone === "closed") return "Closed door: no intimate detail.";
  if (tone === "adult") return "Adult conversation is allowed between willing adults. Do not write out a sex act.";
  return "Suggestive only. No explicit acts.";
}

async function xai(pathname, payload, timeoutMs) {
  const key = apiKey();
  if (!key) {
    const err = new Error("unavailable");
    err.status = 503;
    throw err;
  }
  let lastError = new Error("unavailable");
  for (const base of API_BASES) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(`${base.replace(/\/$/, "")}${pathname}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      const text = await res.text();
      if (!res.ok) {
        lastError = new Error(`grok ${res.status}`);
        lastError.status = 502;
        continue;
      }
      return JSON.parse(text);
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }
  lastError.status = lastError.status || 502;
  throw lastError;
}

function responseText(data) {
  const chat = data?.choices?.[0]?.message?.content;
  if (typeof chat === "string" && chat.trim()) return chat.trim();
  const output = Array.isArray(data?.output) ? data.output : [];
  for (const item of output) {
    const parts = Array.isArray(item?.content) ? item.content : [];
    for (const part of parts) {
      if (part?.type === "output_text" && part.text) return String(part.text).trim();
    }
  }
  if (typeof data?.output_text === "string") return data.output_text.trim();
  return "";
}

async function complete(system, user, timeoutMs) {
  try {
    const data = await xai("/chat/completions", {
      model: TEXT_MODEL,
      temperature: 0.7,
      max_tokens: 220,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }, timeoutMs);
    const text = responseText(data);
    if (text) return text;
  } catch (err) {
    if (err.status === 503) throw err;
  }
  const data = await xai("/responses", {
    model: TEXT_MODEL,
    temperature: 0.7,
    max_output_tokens: 220,
    input: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  }, timeoutMs);
  return responseText(data);
}

async function handleRoom(body) {
  const view = safeView(body.view);
  const system = [
    "You write short room descriptions for an adult text adventure.",
    "Every person is an adult. Invent no exits, items, prices, phone numbers, or puzzle solutions.",
    toneRule(view.tone),
    "Reply with two sentences and nothing else.",
  ].join(" ");
  const user = [
    `Role: ${view.role}.`,
    `Visible: ${view.items.join(", ") || "none"}.`,
    `People: ${view.people.map((p) => `${p.name}, age ${p.age}`).join("; ") || "none"}.`,
    `Locked facts: ${view.description}`,
  ].join(" ");
  const text = clip(await complete(system, user, 12000), 500);
  if (!text) throw Object.assign(new Error("empty"), { status: 502 });
  return { text, source: "grok" };
}

async function handleTalk(body) {
  const view = safeView(body.view);
  const talk = body.talk || {};
  const name = clip(talk.name, 40) || "Someone";
  const age = Math.max(25, Number(talk.age) || 25);
  const fallback = clip(talk.fallback, 280);
  const history = Array.isArray(talk.history) ? talk.history.slice(-6) : [];
  const system = [
    `You are ${name}, age ${age}, ${clip(talk.job, 40) || "a person in this district"}.`,
    `Speak in a ${clip(talk.voice, 40) || "natural"} voice, like a person talking now, not a parser or a narrator.`,
    "Answer what the player actually said. One to three short sentences. You may greet, joke, refuse, or ask a question.",
    "Stay in character. No stage directions about score, money, items moving, or doors opening.",
    "Do not invent phone numbers, prices, puzzle solutions, or a past event that is not in the recent talk.",
    "Keep every fact already present in the fallback line. You can refuse. Every person is an adult.",
    toneRule(view.tone || talk.tone),
  ].join(" ");
  const recent = history.map((turn) => `Player: ${clip(turn?.player, 160) || "(greeting)"} / You: ${clip(turn?.line, 200)}`).join(" | ");
  const user = [
    `Trust: ${Number(talk.trust) || 0} of 5. Consent: ${clip(talk.consent, 20) || "open"}.`,
    `Place: ${view.role}. Visible: ${view.items.join(", ") || "none"}.`,
    recent ? `Recent talk: ${recent}` : "Recent talk: none yet.",
    `Player said: ${clip(talk.playerText, 200) || "(greeting)"}`,
    `Fallback line that must stay true: ${fallback}`,
  ].join(" ");
  const text = clip(await complete(system, user, 15000), 480);
  if (!text) throw Object.assign(new Error("empty"), { status: 502 });
  return { text, source: "grok" };
}

async function handlePicture(body) {
  const view = safeView(body.view);
  const prompt = clip(
    [
      "Cinematic still of a lived-in nightlife interior or street, photographic lighting, no text, no watermark, no minors.",
      "Every person is an adult, clothed, and shown at a natural distance.",
      "No explicit scene, no nudity, no sexual act.",
      `Place: ${view.role}.`,
      view.description,
      view.items.length ? `Visible objects: ${view.items.join(", ")}.` : "",
      view.people.length ? `People present: ${view.people.map((p) => `${p.name}, adult`).join(", ")}.` : "No people in frame unless the place is occupied.",
      toneRule(view.tone),
    ].filter(Boolean).join(" "),
    700,
  );
  const models = [IMAGE_MODEL, "grok-imagine-image"].filter((model, i, all) => all.indexOf(model) === i);
  let lastError = Object.assign(new Error("unavailable"), { status: 502 });
  for (const model of models) {
    try {
      const payload = {
        model,
        prompt,
        n: 1,
        aspect_ratio: "3:2",
        resolution: "1k",
        response_format: "b64_json",
      };
      if (model === "grok-imagine-image-2.0") payload.quality = "low";
      const data = await xai("/images/generations", payload, 45000);
      const image = data?.data?.[0] || {};
      if (image.b64_json) {
        return { mime: image.mime_type || "image/jpeg", b64: image.b64_json, source: "grok", room: view.room };
      }
      if (image.url && /^https:\/\//.test(image.url)) {
        const fetched = await fetch(image.url);
        if (!fetched.ok) continue;
        const buf = Buffer.from(await fetched.arrayBuffer());
        const mime = fetched.headers.get("content-type") || "image/jpeg";
        return { mime: mime.split(";")[0], b64: buf.toString("base64"), source: "grok", room: view.room };
      }
    } catch (err) {
      lastError = err;
      if (err.status === 503) throw err;
    }
  }
  throw lastError;
}

function safeFile(urlPath) {
  const decoded = decodeURIComponent((urlPath || "/").split("?")[0]);
  const relative = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const resolved = path.resolve(ROOT, relative);
  if (!resolved.startsWith(ROOT + path.sep) && resolved !== ROOT) return null;
  const base = path.basename(resolved);
  if (base.startsWith(".") || relative.split(path.sep).includes(".git")) return null;
  return resolved;
}

async function onRequest(req, res) {
  const url = new URL(req.url || "/", `http://${HOST}`);
  try {
    if (url.pathname.startsWith("/api/")) {
      const identity = await getIdentity(req);
      if (!identity.verified) return sendJson(res, 401, { error: "unauthorized" });
    }
    if (req.method === "GET" && url.pathname === "/api/generation") {
      return sendJson(res, 200, { available: !!apiKey(), provider: "grok" });
    }
    if (req.method === "POST" && url.pathname.startsWith("/api/")) {
      if (!allow(req)) return sendJson(res, 429, { error: "busy" });
      inflight += 1;
      try {
        const body = await readBody(req);
        if (url.pathname === "/api/room") return sendJson(res, 200, await handleRoom(body));
        if (url.pathname === "/api/talk") return sendJson(res, 200, await handleTalk(body));
        if (url.pathname === "/api/picture") return sendJson(res, 200, await handlePicture(body));
        return sendJson(res, 404, { error: "unknown" });
      } finally {
        inflight -= 1;
      }
    }
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Method not allowed");
    const file = safeFile(url.pathname);
    if (!file) return send(res, 404, "Not found");
    const stat = fs.existsSync(file) ? fs.statSync(file) : null;
    if (!stat || !stat.isFile()) return send(res, 404, "Not found");
    const ext = path.extname(file).toLowerCase();
    const data = fs.readFileSync(file);
    send(res, 200, req.method === "HEAD" ? "" : data, { "Content-Type": MIME[ext] || "application/octet-stream" });
  } catch (err) {
    const status = err.status || (err.message === "too large" ? 413 : 400);
    if (url.pathname.startsWith("/api/")) return sendJson(res, status === 400 ? 503 : status, { error: "unavailable" });
    send(res, 500, "Server error");
  }
}

const server = http.createServer(onRequest);
server.listen(PORT, HOST, () => {
  process.stdout.write(`Softporn Adventure on http://${HOST}:${PORT}\n`);
});
