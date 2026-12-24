// Every model call goes through Cloudflare AI Gateway (caching, rate limits, spend limits, logs, DLP).
// The model is set in wrangler.toml: a Workers AI model ("@cf/...") or a third-party one ("anthropic/...").

export function textOf(r) {
  if (r == null) return "";
  if (typeof r === "string") return r;
  if (typeof r.response === "string") return r.response;                       // Workers AI text models
  if (r.result && typeof r.result.response === "string") return r.result.response;
  if (Array.isArray(r.choices) && r.choices[0]) {                               // OpenAI-style
    const m = r.choices[0].message || {}; return typeof m.content === "string" ? m.content : (r.choices[0].text || "");
  }
  if (Array.isArray(r.content)) return r.content.filter(c => c.type === "text").map(c => c.text).join(""); // Anthropic-style
  if (Array.isArray(r.output)) return r.output.flatMap(o => o.content || []).filter(c => c.text).map(c => c.text).join("");
  return "";
}

export async function runModel(env, model, messages, { maxTokens = 500, temperature = 0.2, cacheTtl = 0, metadata } = {}) {
  if (!env.AI) throw new Error("AI binding missing");
  const gateway = { id: env.AI_GATEWAY_ID || "default" };
  if (cacheTtl > 0) gateway.cacheTtl = cacheTtl; else gateway.skipCache = true;
  if (metadata) gateway.metadata = metadata;
  const r = await env.AI.run(model, { messages, max_tokens: maxTokens, temperature }, { gateway });
  return textOf(r).trim();
}

/** Pull the first JSON object out of a model reply (tolerates ```json fences and chatter). */
export function parseJsonReply(text) {
  const t = String(text || "").replace(/```(?:json)?/gi, "");
  const start = t.indexOf("{"); if (start < 0) return null;
  let depth = 0, str = false, esc = false;
  for (let i = start; i < t.length; i++) {
    const c = t[i];
    if (str) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') str = false; continue; }
    if (c === '"') str = true; else if (c === "{") depth++; else if (c === "}" && --depth === 0) {
      try { return JSON.parse(t.slice(start, i + 1)); } catch { return null; }
    }
  }
  return null;
}
