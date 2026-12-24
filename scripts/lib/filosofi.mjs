// Update poverty rates from the Insee Filosofi files republished on data.gouv.fr.
export function parseCsv(text) {
  const firstLine = text.slice(0, text.indexOf("\n"));
  const sep = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ";" : ",";
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true; else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.length > 1 || row[0] !== "") rows.push(row); row = []; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift().map(h => h.trim().replace(/^\uFEFF/, ""));
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? "").trim()])));
}

const num = v => { if (v === "" || v == null) return null; const n = Number(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };
const byCode = (rows, col) => { const m = new Map(); for (const r of rows) { const v = num(r.valeur); if (r[col]) m.set(r[col].padStart(col.endsWith("commune") ? 5 : 2, "0"), { v, year: Number(r.annee) || null }); } return m; };

/** Apply new rates to a copy of the data. Returns { data, changes, year }. */
export function applyFilosofi(data, { communes = [], departments = [], regions = [] }) {
  const d = structuredClone(data), changes = [];
  const C = byCode(communes, "geocode_commune"), D = byCode(departments, "geocode_departement"), R = byCode(regions, "geocode_region");
  let year = null;
  for (const c of d.communes) {
    const n = c.insee && C.get(c.insee); if (!n || n.v == null) continue;
    year = year || n.year;
    if (n.v !== c.poverty_rate) { changes.push({ what: `town ${c.name}`, from: c.poverty_rate, to: n.v }); c.poverty_rate = n.v; }
  }
  for (const x of d.departments) {
    const n = D.get(x.code); if (!n || n.v == null) continue;
    year = year || n.year;
    if (n.v !== x.poverty_rate) { changes.push({ what: `department ${x.code} ${x.name}`, from: x.poverty_rate, to: n.v }); x.poverty_rate = n.v; }
  }
  const pr = d.territory.indicators.poverty_rate;
  const reg = pr.region_code && R.get(pr.region_code);
  if (reg && reg.v != null && reg.v !== pr.regional_average) { changes.push({ what: "regional average", from: pr.regional_average, to: reg.v }); pr.regional_average = reg.v; }
  if (year && year !== pr.year) { changes.push({ what: "year", from: pr.year, to: year }); pr.year = year; pr.source = `Insee, Filosofi ${year}`; }
  return { data: d, changes, year };
}

export function report(changes, latest) {
  if (!changes.length) return `No change in the Filosofi figures${latest ? ` (data.gouv files of ${latest})` : ""}.`;
  return [`Filosofi update${latest ? ` — data.gouv files of ${latest}` : ""}: ${changes.length} change(s).`, "", "| Record | Before | After |", "|---|---:|---:|",
    ...changes.map(c => `| ${c.what} | ${c.from ?? "—"} | ${c.to ?? "—"} |`), "",
    "Check before merging: texts in `data/` and `site/index.html` that quote old figures; the footer's source line."].join("\n");
}
