import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { ROOT } from "../scripts/lib/data.mjs";

test("build writes the bundle, the data script and a self-contained page", () => {
  execFileSync(process.execPath, ["scripts/build.mjs"], { cwd: ROOT });
  const bundle = JSON.parse(fs.readFileSync(ROOT + "/site/data/bundle.json", "utf8"));
  assert.equal(bundle.departments.length, 8);
  const js = fs.readFileSync(ROOT + "/site/data/data.js", "utf8");
  assert.ok(js.startsWith("window.OAM_DATA={")); assert.ok(!js.includes("</"));
  const page = fs.readFileSync(ROOT + "/dist/index.html", "utf8");
  assert.ok(!page.includes('src="data/data.js"')); assert.ok(page.includes("window.OAM_DATA="));
});
