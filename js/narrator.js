const BANNED = /\b(child|kid|minor|underage|teen)\b/i;

export async function generationStatus(timeoutMs = 2500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch("/api/generation", { signal: ctrl.signal });
    if (!res.ok) return { available: false, provider: "grok" };
    const data = await res.json();
    return { available: !!data.available, provider: "grok" };
  } catch {
    return { available: false, provider: "grok" };
  } finally {
    clearTimeout(timer);
  }
}

export async function generateRoom(view, timeoutMs = 15000) {
  const data = await postJson("/api/room", { view: publicView(view) }, timeoutMs);
  const text = cleanText(data?.text, 500);
  if (!text || BANNED.test(text)) return null;
  const phone = text.match(/\b\d{3}-\d{4}\b/);
  if (phone && !String(view.description || "").includes(phone[0])) return null;
  return text;
}

export async function generateTalk(talk, view, timeoutMs = 15000) {
  if (!talk || talk.locked) return null;
  const data = await postJson("/api/talk", { talk: publicTalk(talk), view: publicView(view) }, timeoutMs);
  const text = cleanText(data?.text, 480);
  if (!text || BANNED.test(text)) return null;
  if (!keepsTalkFacts(talk.fallback, text)) return null;
  return text;
}

export async function generatePicture(view, timeoutMs = 45000) {
  const data = await postJson("/api/picture", { view: publicView(view) }, timeoutMs);
  if (!data?.b64 || !data?.mime) return null;
  if (!/^image\/(jpeg|jpg|png|webp)$/.test(data.mime)) return null;
  const mime = data.mime === "image/jpg" ? "image/jpeg" : data.mime;
  return `data:${mime};base64,${data.b64}`;
}

export function acceptClue(kind, text, fallback) {
  if (text && !BANNED.test(text)) return text;
  return fallback;
}

function publicView(view) {
  return {
    room: view.room,
    role: view.role,
    items: view.items || [],
    people: (view.people || []).map((p) => ({ name: p.name, age: p.age })),
    tone: view.tone,
    description: view.description,
  };
}

function publicTalk(talk) {
  return {
    name: talk.name,
    age: talk.age,
    job: talk.job,
    voice: talk.voice,
    trust: talk.trust,
    consent: talk.consent,
    playerText: talk.playerText,
    fallback: talk.fallback,
    tone: talk.tone,
    history: (talk.history || []).map((turn) => ({
      player: turn.player,
      line: turn.line,
    })),
  };
}

function cleanText(value, max) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : "";
}

function keepsTalkFacts(fallback, text) {
  const source = String(fallback || "");
  const reply = String(text || "");
  const money = source.match(/\$\d+/g) || [];
  if (money.some((amount) => !reply.includes(amount) && !reply.includes(amount.slice(1)))) return false;
  if (/empty-handed/i.test(source) && !/gift|empty|candy|flower|ring|present|decent/i.test(reply)) return false;
  return true;
}

async function postJson(path, body, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
