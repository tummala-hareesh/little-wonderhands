// Easy | Medium | Hard: every game that has the levels carries the same block, first in its settings.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { ROOT } = require("../helpers");

const read = (id) => fs.readFileSync(path.join(ROOT, "apps", id, "index.html"), "utf8");
const READY = fs.readdirSync(path.join(ROOT, "apps")).filter((id) => read(id).includes('data-group="level" data-val="hard"'));
const MARKS = [["  <!-- level (the same in every game) -->", "<!-- end level -->"],
  ["/* ---------- level (the same in every game) ---------- */\n#levelNote", "/* ---------- end level ---------- */"],
  ["/* ---------- level (the same in every game) ---------- */\n//", "/* ---------- end level ---------- */"]];
const blocks = (s) => MARKS.map(([a, b]) => { const i = s.indexOf(a); return i < 0 ? null : s.slice(i, s.indexOf(b, i)); });

test("the level block is the same in every game that has it, saved under the game's own name", () => {
  test.skip(test.info().project.name !== "desktop", "reads files only");
  expect(READY).toContain("number-pals");
  const first = blocks(read("number-pals"));
  expect(first).not.toContain(null);
  for (const id of READY) {
    const s = read(id);
    expect(blocks(s), id).toEqual(first);
    expect(s, id).toContain(`savedLevel("${id}", "`);
    expect(s, id).toContain(`saveLevel("${id}", level)`);
    expect(s.indexOf("<!-- level"), `${id}: first in settings`).toBeLessThan(s.indexOf('data-group="mode"'));
    expect(s, `${id}: no Little or Big left`).not.toMatch(/data-val="(little|big)"/);
  }
});
