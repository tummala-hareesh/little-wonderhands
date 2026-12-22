// Every extras page is the same page with its own title and tables; tools/extras-sync.js keeps them in step.
const fs = require("fs");
const { test, expect } = require("@playwright/test");
const { sync, shared, split, pages, file, SOURCE } = require("../../tools/extras-sync");

test.skip(({ isMobile }) => isMobile, "file checks don't depend on the device; run once");
const read = (id) => fs.readFileSync(file(id), "utf8");
const OPEN = "---------- extras page (the same in every extras page) ----------", END = "---------- end extras page ----------";

test("everything but the title and the tables is identical (run `node tools/extras-sync.js`)", () => {
  const want = shared(read(SOURCE));
  expect(want.split(OPEN).length - 1, "style, page and script are marked").toBe(3);
  expect(want.split(END).length - 1).toBe(3);
  expect(want, "nothing about one game in the shared parts").not.toMatch(/shape friends(?!' page)/i);
  for (const id of pages()) expect(shared(read(id), id), id).toBe(want);
});

test("the sync tool keeps a page's own title and tables, and is a no-op the second time", () => {
  const source = read(SOURCE), other = read("world-explorer");
  const changed = source.replace("Do it together</h2>", "Do it with me</h2>");
  const now = sync(other, changed);
  expect(now).toContain("Do it with me</h2>");
  expect(split(now)[1]).toBe(split(other)[1]);
  expect(split(now)[3]).toBe(split(other)[3]);
  expect(sync(now, changed)).toBe(now);
});

test("the sync tool brings a page made from the old template up to date", () => {
  const old = `<!DOCTYPE html><html><head><title>Test Pals · for grown-ups</title><style>.old{}</style></head><body><h1>Test Pals</h1><script>
/* ---------- content: every micro app's extras page has these four tables ---------- */
const PRINTS = [
  { href: "print-a.html", name: "A $& B", kind: "Poster", art: '' },
];
const BOOK = {
  title: "Test",
};
const ACTIVITIES = [
  { name: "One" },
];
// A note about the projects.
const CRAFTS = [
  { name: "Two" },
];

/* ---------- page ---------- */
const oldCode = 1;
</script></body></html>`;
  const now = sync(old, read(SOURCE));
  expect(now).toContain("<title>Test Pals · for grown-ups</title>");
  expect(now).toContain('name: "A $& B"');
  expect(now).toContain("// A note about the projects.");
  expect(now).not.toContain("oldCode");
  expect(now).not.toContain("Mystery shape bag");
  expect(shared(now)).toBe(shared(read(SOURCE)));
  expect(() => sync(old.replace("const BOOK", "const BOOKS"), read(SOURCE), "test-pals")).toThrow(/test-pals: no BOOK table/);
});
