// Weekly watcher: has a source we rely on published something new? If so, open ONE GitHub issue
// (with a short AI summary) so a person can run the refresh and review it. It never edits data itself.
import { runModel } from "./ai.js";
import { createIssue, findOpenIssue } from "./github.js";

export const day = s => (s ? String(s).slice(0, 10) : null);

export function latestDate(meta) {
  const dates = [meta.last_update, meta.last_modified, ...(meta.resources || []).map(r => r.last_modified)].map(day).filter(Boolean);
  return dates.sort().pop() || null;
}

export async function runWatch(env, data, { fetchImpl = fetch } = {}) {
  const out = [];
  for (const w of data.territory.watch || []) {
    if (!w.datagouv_dataset) continue;
    try {
      const r = await fetchImpl(`https://www.data.gouv.fr/api/1/datasets/${w.datagouv_dataset}/`, { headers: { accept: "application/json" } });
      if (!r.ok) { out.push({ id: w.id, error: "data.gouv " + r.status }); continue; }
      const meta = await r.json(), latest = latestDate(meta);
      if (!latest || (w.seen && latest <= w.seen)) { out.push({ id: w.id, changed: false, latest }); continue; }
      const title = `[Données] Nouvelle publication : ${w.label} (${latest})`;
      if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) { out.push({ id: w.id, changed: true, latest, issue: null }); continue; }
      if (await findOpenIssue(env, "data-release", title, fetchImpl)) { out.push({ id: w.id, changed: true, latest, issue: "already open" }); continue; }
      const fresh = (meta.resources || []).filter(x => !w.seen || day(x.last_modified) > w.seen);
      let summary = "";
      if (env.AI) {
        try {
          summary = await runModel(env, env.REVIEW_MODEL || env.ASK_MODEL || "@cf/google/gemma-4-26b-a4b-it", [
            { role: "system", content: "In French, in 3 short sentences, say what this public dataset update contains and what a volunteer team maintaining an aid map should check. Use only the metadata given." },
            { role: "user", content: JSON.stringify({ title: meta.title, description: String(meta.description || "").slice(0, 1500), updated_resources: fresh.map(x => ({ title: x.title, format: x.format, last_modified: x.last_modified })) }) }
          ], { maxTokens: 250, temperature: 0.2, metadata: { feature: "watch" } });
        } catch { summary = ""; }
      }
      const body = [
        `Le jeu de données **${meta.title || w.label}** a été mis à jour le **${latest}** (dernière version prise en compte : ${w.seen || "aucune"}).`,
        "", summary && "> " + summary.replace(/\n+/g, "\n> "), summary && "",
        `- Jeu de données : https://www.data.gouv.fr/datasets/${w.datagouv_dataset}/`,
        `- Alimente : ${(w.feeds || []).map(f => "`" + f + "`").join(", ") || "—"}`,
        "", "**Fichiers mis à jour :**", ...fresh.slice(0, 12).map(x => `- ${x.title} (${x.format || "?"}, ${day(x.last_modified)}) — ${x.url}`),
        "", "### À faire", w.id === "filosofi-poverty"
          ? "- [ ] Lancer l'action GitHub **Refresh Filosofi** (onglet Actions → Run workflow) : elle ouvre une pull request avec les nouveaux chiffres et un tableau des écarts."
          : "- [ ] Mettre à jour les fichiers de `data/` concernés.",
        "- [ ] Relire les écarts, adapter les textes qui citent les anciens chiffres", `- [ ] Mettre \`seen\` à \`${latest}\` pour \`${w.id}\` dans \`data/territory.json\``,
        "", "_Ouvert automatiquement par le Worker de veille._"
      ].filter(x => x !== false).join("\n");
      const issue = await createIssue(env, { title, body, labels: ["data-release"] }, fetchImpl);
      out.push({ id: w.id, changed: true, latest, issue: issue.url });
    } catch (e) { out.push({ id: w.id, error: String(e.message || e) }); }
  }
  return out;
}
