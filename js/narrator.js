import { lockedCluePresent } from "./fallback.js";

const BANNED = /\b(child|kid|minor|underage|teen)\b/i;

export async function generateRoom(view, timeoutMs = 4000) {
  const prompt = [
    "Describe one room of a seedy adult nightlife adventure in two sentences.",
    "Keep every person an adult. No explicit acts. No new exits, items, prices, or phone numbers.",
    `Role: ${view.role}.`,
    `Visible: ${view.items.join(", ") || "none"}.`,
    `People: ${view.people.map((p) => `${p.name}, ${p.age}`).join("; ") || "none"}.`,
    `Locked description: ${view.description}`,
  ].join(" ");
  const text = await fetchText(prompt, timeoutMs);
  if (!text || BANNED.test(text)) return null;
  if (/\b\d{3}-\d{4}\b/.test(text) && !view.description.includes(text.match(/\b\d{3}-\d{4}\b/)[0])) return null;
  return text;
}

export async function generatePicture(view, timeoutMs = 6000) {
  const prompt = encodeURIComponent(
    `Adult nightlife illustration, no text, no minors, clothed people. ${view.role}. ${view.description}`.slice(0, 300),
  );
  const url = `https://image.pollinations.ai/prompt/${prompt}?width=768&height=512&nologo=true`;
  const ok = await probe(url, timeoutMs);
  return ok ? url : null;
}

export function acceptClue(kind, text, fallback) {
  if (text && lockedCluePresent(kind, text) && !BANNED.test(text)) return text;
  return fallback;
}

async function fetchText(prompt, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const url = `https://text.pollinations.ai/${encodeURIComponent(prompt)}`;
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    const text = (await res.text()).trim();
    return text.slice(0, 500);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function probe(url, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: "GET", signal: ctrl.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
