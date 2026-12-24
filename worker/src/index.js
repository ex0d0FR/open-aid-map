// open-aid-map Worker: serves the static site (assets) and a small API.
//   GET  /api/health      — what the API can do here
//   POST /api/ask         — "Ask the map", answered from the site's data only
//   POST /api/contribute  — contribution → checks → AI review → GitHub issue
//   cron                  — weekly watch for new releases of the sources we use
import { json, loadBundle, allowed, originOk } from "./util.js";
import { handleAsk } from "./ask.js";
import { handleContribute } from "./contribute.js";
import { runWatch } from "./watch.js";

export const VERSION = "1.0.0";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Not found", { status: 404 });
    try {
      if (url.pathname === "/api/health" && request.method === "GET") {
        return json({ ok: true, version: VERSION, ask: !!env.AI, contribute: !!(env.GITHUB_TOKEN && env.GITHUB_REPO), turnstile: env.TURNSTILE_SITEKEY || null });
      }
      if (request.method !== "POST") return json({ error: "method not allowed" }, 405, { allow: "POST" });
      if (!originOk(request, env)) return json({ error: "origin not allowed" }, 403);
      if (url.pathname === "/api/ask") {
        if (!env.AI) return json({ error: "ask is not enabled" }, 503);
        if (!(await allowed(env.ASK_LIMITER, request, "ask"))) return json({ error: "rate limited" }, 429, { "retry-after": "60" });
        return await handleAsk(request, env, await loadBundle(env, url.origin));
      }
      if (url.pathname === "/api/contribute") {
        if (!(await allowed(env.CONTRIB_LIMITER, request, "contribute"))) return json({ error: "rate limited" }, 429, { "retry-after": "60" });
        return await handleContribute(request, env, await loadBundle(env, url.origin));
      }
      return json({ error: "not found" }, 404);
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500) console.error("api error", url.pathname, e && e.message);
      return json({ error: status >= 500 ? "server error" : e.message }, status);
    }
  },

  async scheduled(event, env, ctx) {
    const data = await loadBundle(env, env.SITE_URL || "https://assets.local");
    const res = await runWatch(env, data);
    console.log("watch", JSON.stringify(res));
  }
};
