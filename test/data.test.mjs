import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData, check } from "../scripts/lib/data.mjs";

test("the shipped data is valid", () => {
  assert.deepEqual(check(loadData()), []);
});

test("the checker catches the usual mistakes", () => {
  const d = structuredClone(loadData());
  d.communes[0].dept = "99";                                   // unknown department
  d.communes[1].lat = d.communes[1].lon;                       // swapped coordinates
  d.places[0].notes = [{ fr: "Note" }];                        // missing translations
  d.directory.entries[0].commune = "Nowhere";                  // unknown town
  d.directory.entries.push({ ...d.directory.entries[1] });      // duplicate id
  const errs = check(d).join("\n");
  for (const bit of ["unknown dept", "outside the territory", 'missing "en"', '"Nowhere" is not in communes.json', "duplicate"]) assert.match(errs, new RegExp(bit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("schema errors name the file and the field", () => {
  const d = structuredClone(loadData());
  d.departments[0].poverty_rate = "high";
  assert.match(check(d)[0], /^data\/departments\.json\/0\/poverty_rate: must be number/);
});
