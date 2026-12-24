#!/usr/bin/env node
// Check every data file. Run: npm run validate
import { loadData, check, warnings } from "./lib/data.mjs";
let d;
try { d = loadData(); } catch (e) { console.error("✗ A data file is not valid JSON:\n  " + e.message); process.exit(1); }
const errs = check(d), warns = warnings(d);
for (const w of warns) console.warn("⚠ " + w);
if (errs.length) { console.error(`✗ ${errs.length} problem(s):`); for (const e of errs) console.error("  - " + e); process.exit(1); }
console.log(`✓ Data is valid: ${d.departments.length} departments, ${d.communes.length} towns, ${d.places.length} map points, ${d.directory.entries.length} directory records.`);
