#!/usr/bin/env node
// Build the deployable site from data/: site/data/{bundle.json,data.js} and dist/index.html (one self-contained file).
import fs from "node:fs";
import path from "node:path";
import { ROOT, loadData, check } from "./lib/data.mjs";

const d = loadData();
const errs = check(d);
if (errs.length) { console.error("✗ Fix the data first (npm run validate):"); errs.forEach(e => console.error("  - " + e)); process.exit(1); }

const bundle = { version: 1, ...d };
const json = JSON.stringify(bundle);
const out = path.join(ROOT, "site/data");
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "bundle.json"), json);
// Escape "</" so the data can never close the <script> tag it sits in.
const js = "window.OAM_DATA=" + json.replace(/<\//g, "<\\/") + ";\n";
fs.writeFileSync(path.join(out, "data.js"), js);

const page = fs.readFileSync(path.join(ROOT, "site/index.html"), "utf8");
const tag = '<script src="data/data.js"></script>';
if (!page.includes(tag)) { console.error("✗ site/index.html must load " + tag); process.exit(1); }
fs.mkdirSync(path.join(ROOT, "dist"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "dist/index.html"), page.replace(tag, () => "<script>" + js + "</script>"));
console.log(`✓ Built site/data/bundle.json (${(json.length / 1024).toFixed(0)} KB) and dist/index.html`);
