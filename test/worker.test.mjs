import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import worker from "../worker/src/index.js";
import { retrieve, tidyAnswer } from "../worker/src/ask.js";
import { plainChecks, handleContribute } from "../worker/src/contribute.js";
import { runWatch, latestDate } from "../worker/src/watch.js";
import { parseJsonReply, textOf } from "../worker/src/ai.js";
import { resetBundleCache } from "../worker/src/util.js";
import { loadData } from "../scripts/lib/data.mjs";

const data = loadData();
const bundle = JSON.stringify({ version: 1, ...data });
const SITE = "https://idf.example.org";

function makeEnv(over = {}) {
  const calls = [];
  const env = {
    AI_GATEWAY_ID: "gw-test", ASK_MODEL: "@cf/test/model", GITHUB_REPO: "me/open-aid-map",
    ASSETS: { fetch: async req => new URL(req.url).pathname === "/data/bundle.json" ? new Response(bundle) : new Response("page") },
    AI: { run: async (model, input, opts) => { calls.push({ model, input, opts }); return env._reply(input); } },
    _reply: () => ({ response: "Champigny-sur-Marne [[com:Champigny-sur-Marne]] — appelez avant. [[com:Atlantis]]" }),
    ASK_LIMITER: { limit: async () => ({ success: true }) },
    CONTRIB_LIMITER: { limit: async () => ({ success: true }) },
    ...over
  };
  env._calls = calls;
  return env;
}
const post = (path, body, headers = {}) => new Request(SITE + path, { method: "POST", headers: { "content-type": "application/json", origin: SITE, "cf-connecting-ip": "203.0.113.9", ...headers }, body: JSON.stringify(body) });
beforeEach(() => resetBundleCache());

test("health says what is switched on", async () => {
  const r = await worker.fetch(new Request(SITE + "/api/health"), makeEnv());
  assert.deepEqual(await r.json(), { ok: true, version: "1.0.0", ask: true, contribute: false, turnstile: null });
  const r2 = await worker.fetch(new Request(SITE + "/api/health"), makeEnv({ GITHUB_TOKEN: "x" }));
  assert.equal((await r2.json()).contribute, true);
});

test("non-API paths are served from the static assets", async () => {
  const r = await worker.fetch(new Request(SITE + "/"), makeEnv());
  assert.equal(await r.text(), "page");
});

test("retrieval finds the town, its summer centres and its directory", () => {
  const { ctx, keys } = retrieve("Où trouver de l'aide alimentaire en août près de Champigny ?", data, "fr");
  const town = ctx.places.find(p => p.key === "com:Champigny-sur-Marne");
  assert.ok(town, "town found");
  assert.ok(ctx.topics.includes("food"));
  assert.equal(town.nearest_summer_centres[0].key, "id:asa-creteil");
  assert.ok(town.help_in_town.some(e => e.name === "Secours Populaire"));
  assert.ok(keys.has("id:qpv-le-bois-l-abbe") && keys.has("dep:94"));
});

test("retrieval by department code and in Spanish", () => {
  const { ctx } = retrieve("¿Qué barrios de Val-d'Oise son los más pobres?", data, "es");
  const dep = ctx.places.find(p => p.key === "dep:95");
  assert.ok(dep); assert.match(dep.need, /pobreza/);
  assert.ok(retrieve("centres d'été dans le 91 ?", data).ctx.places.some(p => p.key === "dep:91"));
});

test("a vague question gets the regional overview", () => {
  const { ctx } = retrieve("Which departments have no summer food centre?", data, "en");
  assert.equal(ctx.region_overview.length, 8);
});

test("ask answers through AI Gateway, with cache, and drops unknown place keys", async () => {
  const env = makeEnv();
  const r = await worker.fetch(post("/api/ask", { q: "aide alimentaire à Champigny ?", lang: "fr" }), env);
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.answer, "Champigny-sur-Marne [[com:Champigny-sur-Marne]] — appelez avant.");
  assert.deepEqual(j.places, ["com:Champigny-sur-Marne"]);
  const call = env._calls[0];
  assert.equal(call.model, "@cf/test/model");
  assert.deepEqual(call.opts.gateway.id, "gw-test");
  assert.equal(call.opts.gateway.cacheTtl, 86400);
  assert.match(call.input.messages[0].content, /Answer in French/);
  assert.match(call.input.messages[1].content, /"key":"com:Champigny-sur-Marne"/);
});

test("ask refuses other origins, floods and empty questions", async () => {
  assert.equal((await worker.fetch(post("/api/ask", { q: "test question" }, { origin: "https://evil.example" }), makeEnv())).status, 403);
  assert.equal((await worker.fetch(post("/api/ask", { q: "test question" }), makeEnv({ ASK_LIMITER: { limit: async () => ({ success: false }) } }))).status, 429);
  assert.equal((await worker.fetch(post("/api/ask", { q: "a" }), makeEnv())).status, 400);
  assert.equal((await worker.fetch(new Request(SITE + "/api/ask"), makeEnv())).status, 405);
  assert.equal((await worker.fetch(post("/api/ask", { q: "partner site question" }, { origin: "https://partner.example" }), makeEnv({ ALLOWED_ORIGINS: "https://partner.example" }))).status, 200);
});

test("model replies in any common shape are read", () => {
  assert.equal(textOf({ response: "a" }), "a");
  assert.equal(textOf({ choices: [{ message: { content: "b" } }] }), "b");
  assert.equal(textOf({ content: [{ type: "text", text: "c" }] }), "c");
  assert.deepEqual(parseJsonReply('Sure!\n```json\n{"complete": true, "x": "a } b"}\n```'), { complete: true, x: "a } b" });
  assert.equal(tidyAnswer("<b>Hi</b> [[dep:99]]", new Set(["dep:94"])), "Hi");
});

const good = { kind: "new_organisation", place: "Champigny-sur-Marne", name: "Épicerie solidaire du Plateau", address: "3 rue de la Paix", phone: "01 45 00 00 00", website: "epicerie.example.org", description: "Épicerie solidaire ouverte le mercredi de 10 h à 12 h, sur orientation du CCAS.", consent: true, lang: "fr" };

test("plain checks: required fields, honeypot, blocked numbers, flags", () => {
  assert.deepEqual(plainChecks({ ...good, consent: false, description: "court" }).problems, ["consent", "description"]);
  assert.equal(plainChecks({ ...good, url2: "http://spam" }).spam, true);
  assert.deepEqual(plainChecks({ ...good, description: "Mon numéro de sécu 1 85 05 78 006 084 36 pour le dossier" }).blocked, ["social_security_number"]);
  assert.deepEqual(plainChecks({ ...good, description: "Payer sur FR76 3000 6000 0112 3456 7890 189 merci" }).blocked, ["bank_account_number"]);
  assert.deepEqual(plainChecks({ ...good, description: "Carte 4111 1111 1111 1111 trouvée devant la mairie" }).blocked, ["card_number"]);
  const f = plainChecks({ ...good, phone: "06 12 34 56 78", description: "Des personnes dorment sous le pont de la gare, il faudrait une maraude." });
  assert.deepEqual(f.flags, ["mobile_number", "rough_sleeping_location"]);
  assert.deepEqual(plainChecks({ ...good, description: "Repas réservé aux membres de notre église le dimanche." }).flags, ["religious_condition"]);
  assert.equal(plainChecks(good).d.website, "https://epicerie.example.org/");
  assert.deepEqual(plainChecks(good).flags, []);
});

test("contribution: AI review + GitHub issue with a proposed record", async () => {
  const env = makeEnv({ GITHUB_TOKEN: "t", _reply: () => ({ response: '```json\n{"complete": false, "missing": ["les jours d\'ouverture en été"], "is_organisation": true, "personal_data": false, "rough_sleeping_location": false, "religious_condition": false, "possible_duplicate": "nope", "category": "food", "description": {"fr": "Épicerie solidaire, mercredi 10 h–12 h, sur orientation du CCAS.", "en": "Solidarity grocery, Wednesdays 10am–12pm, CCAS referral.", "es": "Tienda solidaria, miércoles 10–12 h, por derivación del CCAS."}, "summary_fr": "Nouvelle épicerie solidaire à Champigny."}\n```' }) });
  const sent = [];
  const fetchImpl = async (url, init) => { sent.push({ url, init }); return new Response(JSON.stringify({ number: 7, html_url: "https://github.com/me/open-aid-map/issues/7" }), { status: 201 }); };
  const r = await handleContribute(post("/api/contribute", good), env, data, { fetchImpl });
  const j = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(j, { ok: true, delivered: true, issue_url: "https://github.com/me/open-aid-map/issues/7", review: { complete: false, missing: ["les jours d'ouverture en été"] } });
  assert.equal(sent[0].url, "https://api.github.com/repos/me/open-aid-map/issues");
  const issue = JSON.parse(sent[0].init.body);
  assert.deepEqual(issue.labels, ["contribution", "new-organisation"]);
  assert.match(issue.title, /^\[Nouvelle structure\] Épicerie solidaire du Plateau/);
  assert.match(issue.body, /"commune": "Champigny-sur-Marne"/);
  assert.match(issue.body, /"en": "Solidarity grocery/);
  assert.doesNotMatch(issue.body, /Doublon possible/);           // made-up id dropped
  assert.equal(sent[0].init.headers.authorization, "Bearer t");
  assert.equal(env._calls[0].opts.gateway.skipCache, true);       // reviews are never cached
});

test("contribution: private data is masked and rough-sleeping locations withheld", async () => {
  const env = makeEnv({ GITHUB_TOKEN: "t", _reply: () => ({ response: "not json at all" }) });
  const sent = [];
  const fetchImpl = async (url, init) => { sent.push(JSON.parse(init.body)); return new Response(JSON.stringify({ number: 8, html_url: "u" })); };
  const body = { ...good, kind: "local_need", name: "", phone: "06 12 34 56 78", description: "Des familles dorment sous le pont, contact jean.dupont@mail.fr" };
  const j = await (await handleContribute(post("/api/contribute", body), env, data, { fetchImpl })).json();
  assert.equal(j.ok, true); assert.equal(j.review, null);
  const issue = sent[0];
  assert.ok(issue.labels.includes("needs-care"));
  assert.doesNotMatch(issue.body, /06 12 34 56 78|jean\.dupont|pont/);
  assert.match(issue.body, /Description retenue/);
  assert.match(issue.body, /Revue IA indisponible/);
});

test("contribution: errors are explained in the visitor's language", async () => {
  const env = makeEnv();
  let r = await handleContribute(post("/api/contribute", { ...good, name: "", lang: "es" }), env, data);
  assert.equal(r.status, 400); assert.match((await r.json()).message, /el nombre de la entidad/);
  r = await handleContribute(post("/api/contribute", { ...good, description: "IBAN FR76 3000 6000 0112 3456 7890 189", lang: "en" }), env, data);
  assert.equal(r.status, 422); assert.match((await r.json()).message, /can't be published/);
  r = await handleContribute(post("/api/contribute", good), env, data);             // no GitHub token: checked but not delivered
  assert.deepEqual(Object.keys(await r.json()), ["ok", "delivered", "issue_url", "review"]);
  r = await handleContribute(post("/api/contribute", { ...good, turnstile: "" }), makeEnv({ TURNSTILE_SECRET: "s" }), data);
  assert.equal(r.status, 403);
});

test("watch: opens one issue per new release, never twice", async () => {
  assert.equal(latestDate({ last_modified: "2026-11-04T15:13:30", resources: [{ last_modified: "2027-08-10T09:00:00" }] }), "2027-08-10");
  const issues = [];
  const mk = (resDate, open = []) => async (url, init = {}) => {
    if (url.startsWith("https://www.data.gouv.fr/")) return new Response(JSON.stringify({ title: "Taux de pauvreté", last_modified: resDate + "T10:00:00", resources: [{ title: "Taux de pauvreté - commune", format: "csv", url: "https://static.data.gouv.fr/x.csv", last_modified: resDate + "T10:00:00" }] }));
    if (init.method === "POST") { issues.push(JSON.parse(init.body)); return new Response(JSON.stringify({ number: 1, html_url: "https://github.com/me/r/issues/1" })); }
    return new Response(JSON.stringify(open));
  };
  const env = makeEnv({ GITHUB_TOKEN: "t", _reply: () => ({ response: "Nouvelle édition 2024 des taux de pauvreté." }) });
  assert.deepEqual(await runWatch(env, data, { fetchImpl: mk("2026-11-04") }), [{ id: "filosofi-poverty", changed: false, latest: "2026-11-04" }]);
  const res = await runWatch(env, data, { fetchImpl: mk("2027-08-10") });
  assert.equal(res[0].issue, "https://github.com/me/r/issues/1");
  assert.deepEqual(issues[0].labels, ["data-release"]);
  assert.match(issues[0].body, /Refresh Filosofi/); assert.match(issues[0].body, /> Nouvelle édition 2024/);
  const again = await runWatch(env, data, { fetchImpl: mk("2027-08-10", [{ title: issues[0].title }]) });
  assert.equal(again[0].issue, "already open"); assert.equal(issues.length, 1);
});
