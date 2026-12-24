// Small shared helpers for the Worker.
export const LANGS = ["fr", "en", "es"];
export const LANG_NAME = { fr: "French", en: "English", es: "Spanish" };

export function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...extra }
  });
}

export const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[’'\-–·()?,.;:!¿¡"«»/]/g, " ").replace(/\s+/g, " ").trim();

export function km(aLat, aLon, bLat, bLon) {
  const R = 6371, r = Math.PI / 180, dLa = (bLat - aLat) * r, dLo = (bLon - aLon) * r;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Plain text only: no tags, no control characters, bounded length. */
export function clean(v, max) {
  return String(v ?? "").replace(/<[^>]*>/g, "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/[ \t]+/g, " ").trim().slice(0, max);
}

let cached = null;
/** The site's data bundle, served by the same Worker's static assets. */
export async function loadBundle(env, origin = "https://assets.local") {
  if (cached && Date.now() - cached.at < 5 * 60e3) return cached.data;
  let res;
  if (env.ASSETS) res = await env.ASSETS.fetch(new Request(new URL("/data/bundle.json", origin)));
  else if (env.SITE_URL) res = await fetch(new URL("/data/bundle.json", env.SITE_URL));
  else throw new Error("No ASSETS binding or SITE_URL to read the data from");
  if (!res.ok) throw new Error("Could not load data/bundle.json: " + res.status);
  const data = await res.json();
  cached = { at: Date.now(), data };
  return data;
}
export function resetBundleCache() { cached = null; }

/** Per-visitor rate limit with the Workers Rate Limiting binding (no IP is stored). */
export async function allowed(limiter, request, scope) {
  if (!limiter) return true;
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(scope + ":" + ip));
  const key = [...new Uint8Array(digest)].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
  const { success } = await limiter.limit({ key });
  return success;
}

/** Only accept browser POSTs from our own site (or an allowed partner origin). */
export function originOk(request, env) {
  const origin = request.headers.get("origin");
  if (!origin) return true; // server-to-server or same-origin navigation
  const self = new URL(request.url).origin;
  const allowedList = String(env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  return origin === self || allowedList.includes(origin);
}

export async function readJson(request, maxBytes = 16000) {
  const text = await request.text();
  if (text.length > maxBytes) throw Object.assign(new Error("Request too large"), { status: 413 });
  try { return JSON.parse(text || "{}"); } catch { throw Object.assign(new Error("Invalid JSON"), { status: 400 }); }
}
