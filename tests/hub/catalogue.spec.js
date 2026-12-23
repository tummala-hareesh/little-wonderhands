// hub/catalogue.js (what the buddy and the grown-ups pages read) matches the playroom and the extras pages.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { test, expect } = require("@playwright/test");
const { build, OUT } = require("../../tools/catalogue");
const { ROOT } = require("../helpers");

test.skip(({ isMobile }) => isMobile, "file checks don't depend on the device; run once");

test("the catalogue is up to date (run `node tools/catalogue.js`)", () => {
  expect(fs.readFileSync(OUT, "utf8")).toBe(build());
});

test("every game lists its curriculum codes and search words, and every code is in the checklist", () => {
  const box = {};
  vm.runInNewContext(build(), box);
  const checklist = fs.readFileSync(path.join(ROOT, "docs", "ontario-kindergarten-checklist.md"), "utf8");
  for (const a of box.CATALOGUE) {
    expect(a.k && a.k.length, `${a.id}.k`).toBeGreaterThan(0);
    for (const code of a.k) expect(checklist, `${a.id}: ${code}`).toContain(`| ${code} |`);
    expect(a.find && a.find.length, `${a.id}.find`).toBeGreaterThanOrEqual(5);
    for (const w of a.find) expect(w, a.id).toBe(w.toLowerCase());
  }
});
