import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, applyFilosofi, report } from "../scripts/lib/filosofi.mjs";
import { loadData } from "../scripts/lib/data.mjs";

test("parses comma and semicolon CSV with quotes", () => {
  assert.deepEqual(parseCsv('annee,geocode_commune,libelle_commune,valeur\n2024,94017,"Champigny-sur-Marne, ville",24.1\n2024,92047,Marnes,\n'),
    [{ annee: "2024", geocode_commune: "94017", libelle_commune: "Champigny-sur-Marne, ville", valeur: "24.1" }, { annee: "2024", geocode_commune: "92047", libelle_commune: "Marnes", valeur: "" }]);
  assert.equal(parseCsv("\uFEFFa;b\r\n1;2,5\r\n")[0].b, "2,5");
});

test("applies new rates and the new year, and reports them", () => {
  const data = loadData();
  const { data: next, changes } = applyFilosofi(data, {
    communes: [{ annee: "2024", geocode_commune: "94017", valeur: "24.1" }, { annee: "2024", geocode_commune: "93066", valeur: "38.6" }, { annee: "2024", geocode_commune: "92047", valeur: "" }],
    departments: [{ annee: "2024", geocode_departement: "94", valeur: "18,9" }],
    regions: [{ annee: "2024", geocode_region: "11", valeur: "17.5" }]
  });
  assert.equal(next.communes.find(c => c.name === "Champigny-sur-Marne").poverty_rate, 24.1);
  assert.equal(next.departments.find(d => d.code === "94").poverty_rate, 18.9);
  assert.equal(next.territory.indicators.poverty_rate.year, 2024);
  assert.equal(next.territory.indicators.poverty_rate.regional_average, 17.5);
  assert.equal(changes.length, 4);                                     // Saint-Denis unchanged
  assert.equal(data.communes.find(c => c.name === "Champigny-sur-Marne").poverty_rate, 23.2); // input untouched
  assert.match(report(changes, "2027-08-10"), /\| town Champigny-sur-Marne \| 23\.2 \| 24\.1 \|/);
});
