// Load the source data files and check them. Used by build, validate and tests.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));

export function loadData(root = ROOT){
  const r = f => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
  return {
    territory: r("data/territory.json"),
    departments: r("data/departments.json"),
    communes: r("data/communes.json"),
    places: r("data/places.json"),
    directory: r("data/directory.json"),
    geo: { departments: r("data/geo/departments.geojson") }
  };
}

let ajv;
function validators(){
  if (ajv) return ajv;
  ajv = new Ajv({ allErrors: true, strict: false });
  for (const f of fs.readdirSync(path.join(ROOT, "schema"))) ajv.addSchema(read("schema/" + f));
  return ajv;
}
const SCHEMA = { territory: "territory.schema.json", departments: "departments.schema.json", communes: "communes.schema.json", places: "places.schema.json", directory: "directory.schema.json" };

/** Returns a list of human-readable problems. Empty list = valid. */
export function check(d){
  const errs = [], a = validators();
  for (const [k, id] of Object.entries(SCHEMA)) {
    const v = a.getSchema(id);
    if (!v(d[k])) for (const e of v.errors) errs.push(`data/${k}.json${e.instancePath || ""}: ${e.message}${e.params && e.params.allowedValues ? " (" + e.params.allowedValues.join(", ") + ")" : ""}`);
  }
  if (errs.length) return errs; // cross-checks need the right shapes

  const langs = d.territory.languages;
  const deptCodes = new Set(d.departments.map(x => x.code));
  const comNames = new Set(d.communes.map(x => x.name));
  const dup = (arr, key, file) => { const seen = new Set(); arr.forEach((x, i) => { const v = key(x); if (seen.has(v)) errs.push(`${file}[${i}]: duplicate "${v}"`); seen.add(v); }); };
  dup(d.departments, x => x.code, "data/departments.json");
  dup(d.communes, x => x.name, "data/communes.json");
  dup(d.communes.filter(x => x.insee), x => x.insee, "data/communes.json (insee)");
  dup(d.places, x => x.id, "data/places.json");
  dup(d.directory.entries, x => x.id, "data/directory.json");

  if (!deptCodes.has(d.territory.home.dept)) errs.push(`data/territory.json: home.dept "${d.territory.home.dept}" is not in departments.json`);
  if (d.territory.home.commune && !comNames.has(d.territory.home.commune)) errs.push(`data/territory.json: home.commune "${d.territory.home.commune}" is not in communes.json`);
  const [[w, s], [e, n]] = d.territory.map.bounds;
  const inside = (lat, lon) => lon >= w - 0.5 && lon <= e + 0.5 && lat >= s - 0.5 && lat <= n + 0.5;

  d.communes.forEach((c, i) => {
    if (!deptCodes.has(c.dept)) errs.push(`data/communes.json[${i}] ${c.name}: unknown dept "${c.dept}"`);
    if (!inside(c.lat, c.lon)) errs.push(`data/communes.json[${i}] ${c.name}: position is outside the territory (lat/lon swapped?)`);
    if (c.insee && /^\d\d/.test(c.dept) && c.dept.length === 2 && !c.insee.startsWith(c.dept)) errs.push(`data/communes.json[${i}] ${c.name}: insee ${c.insee} does not start with dept ${c.dept}`);
  });
  d.places.forEach((p, i) => {
    if (!inside(p.lat, p.lon)) errs.push(`data/places.json[${i}] ${p.name}: position is outside the territory (lat/lon swapped?)`);
    if ((p.type === "summer_centre") !== p.id.startsWith("asa-")) errs.push(`data/places.json[${i}] ${p.name}: id prefix must be "asa-" for summer centres and "qpv-" for neighbourhoods`);
  });
  d.directory.entries.forEach((x, i) => {
    if (x.scope === "commune" && !comNames.has(x.commune)) errs.push(`data/directory.json entries[${i}] ${x.name}: commune "${x.commune}" is not in communes.json`);
    if (x.scope === "department" && !deptCodes.has(x.dept)) errs.push(`data/directory.json entries[${i}] ${x.name}: dept "${x.dept}" is not in departments.json`);
    if (x.checked && new Date(x.checked.date) > new Date(Date.now() + 864e5)) errs.push(`data/directory.json entries[${i}] ${x.name}: checked.date is in the future`);
  });
  // every translated text has every site language
  const walk = (o, where) => {
    if (Array.isArray(o)) return o.forEach((x, i) => walk(x, `${where}[${i}]`));
    if (o && typeof o === "object") {
      if (typeof o.fr === "string" && Object.values(o).every(v => typeof v === "string")) {
        for (const l of langs) if (!o[l]) errs.push(`${where}: missing "${l}" translation`);
        return;
      }
      for (const [k, v] of Object.entries(o)) walk(v, `${where}.${k}`);
    }
  };
  for (const k of ["departments", "communes", "places", "directory"]) walk(d[k], `data/${k}.json`);
  return errs;
}

/** Data quality warnings that should not block a build. */
export function warnings(d){
  const w = [], now = Date.now();
  d.directory.entries.forEach(x => {
    if (x.scope !== "everywhere" && !x.checked) w.push(`${x.name}: no "checked" date`);
    else if (x.checked && now - new Date(x.checked.date) > 200 * 864e5) w.push(`${x.name}: last checked ${x.checked.date} — over 6 months ago`);
  });
  return w;
}
