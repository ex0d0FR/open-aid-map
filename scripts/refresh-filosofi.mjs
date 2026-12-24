#!/usr/bin/env node
// Fetch the latest Filosofi poverty rates from data.gouv.fr and update data/*.json.
//   node scripts/refresh-filosofi.mjs           show what would change
//   node scripts/refresh-filosofi.mjs --write   write the files and refresh-report.md
import fs from "node:fs";
import path from "node:path";
import { ROOT, loadData, check } from "./lib/data.mjs";
import { parseCsv, applyFilosofi, report } from "./lib/filosofi.mjs";

const write = process.argv.includes("--write");
const data = loadData();
const watch = (data.territory.watch || []).find(w => w.id === "filosofi-poverty");
if (!watch) { console.error("No 'filosofi-poverty' entry in data/territory.json → watch"); process.exit(1); }

const meta = await (await fetch(`https://www.data.gouv.fr/api/1/datasets/${watch.datagouv_dataset}/`)).json();
const find = re => (meta.resources || []).find(r => re.test(r.title || "") && /csv/i.test(r.format || r.url || ""));
const get = async r => r ? parseCsv(await (await fetch(r.url)).text()) : [];
const [communes, departments, regions] = await Promise.all([find(/commune/i), find(/d[ée]partement/i), find(/r[ée]gion/i)].map(get));
const latest = [meta.last_modified, ...(meta.resources || []).map(r => r.last_modified)].filter(Boolean).map(s => s.slice(0, 10)).sort().pop();

const { data: next, changes } = applyFilosofi(data, { communes, departments, regions });
const txt = report(changes, latest);
console.log(txt);
if (!write) process.exit(0);
const w = next.territory.watch.find(x => x.id === "filosofi-poverty"); if (latest) w.seen = latest;
const errs = check(next); if (errs.length) { console.error("✗ Updated data would be invalid:", errs); process.exit(1); }
const save = (f, o) => fs.writeFileSync(path.join(ROOT, "data", f), JSON.stringify(o, null, 2) + "\n");
save("communes.json", next.communes); save("departments.json", next.departments); save("territory.json", next.territory);
fs.writeFileSync(path.join(ROOT, "refresh-report.md"), txt + "\n");
console.log("✓ Files written.");
