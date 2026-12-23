// Content-table integrity and question generation for Town Helpers.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { TABLES, allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "town-helpers");
  C = await page.evaluate((names) => Object.fromEntries([...names, "CLIPS_RECORDED", "MAP_PLACES"].map((n) => [n, eval(n)])), TABLES);
});

const allClips = () => sharedAllClips(C);
const unique = (list) => expect(new Set(list).size).toBe(list.length);

test("helpers: unique, drawn, and each one either helps somebody or has a place on the map", async ({ page }) => {
  expect(C.HELPERS.length).toBeGreaterThanOrEqual(14);
  const keys = C.HELPERS.map((h) => h.k), places = C.PLACES.map((p) => p.k);
  unique(keys);
  for (const h of C.HELPERS) {
    expect(h.name, h.k).toMatch(/^[a-z ]+$/);
    expect(!!(h.need || h.place), h.k).toBe(true);
    if (h.need) {
      expect(h.need, h.k).toMatch(/^[A-Z].*!$/);
      expect(h.can, h.k).toContain(h.name); // the answer names the helper
      for (const n of h.not) expect(keys, `${h.k}.not`).toContain(n);
      expect(h.not, h.k).not.toContain(h.k);
    }
    if (h.place) {
      expect(places, h.k).toContain(h.place);
      for (const p of h.far) expect(places, `${h.k}.far`).toContain(p);
      expect(h.far, h.k).not.toContain(h.place);
    }
  }
  const undrawn = await page.evaluate(() => HELPERS.filter((h) => !PEOPLE[h.k] || (h.need && needScene(h.k, false) === needScene(h.k, true))).map((h) => h.k));
  expect(undrawn).toEqual([]);
});

test("a need never says the helper's name, so the picture and the words don't give it away", () => {
  for (const h of C.HELPERS.filter((x) => x.need)) expect(h.need.toLowerCase(), h.k).not.toContain(h.name);
});

test("places: every one has a helper, a drawing and a line that names it", async ({ page }) => {
  unique(C.PLACES.map((p) => p.k));
  expect(new Set(C.HELPERS.filter((h) => h.place).map((h) => h.place))).toEqual(new Set(C.PLACES.map((p) => p.k)));
  for (const p of C.PLACES) expect(p.say, p.k).toContain(p.name);
  expect(await page.evaluate(() => PLACES.filter((p) => !PLACE_BODY[p.k]).map((p) => p.k))).toEqual([]);
});

test("ways to help: at least 4, each with a label, words and drawings", async ({ page }) => {
  expect(C.WAYS.length).toBeGreaterThanOrEqual(4);
  unique(C.WAYS.map((w) => w.k));
  for (const w of C.WAYS) { expect(w.label, w.k).toMatch(/^[A-Z]/); expect(w.say, w.k).toMatch(/^You .*!$/); }
  expect(await page.evaluate(() => WAYS.filter((w) => !WAY_ART[w.k] || !WAY_SCENE[w.k]).map((w) => w.k))).toEqual([]);
});

test("the words never point out how somebody looks, dresses or moves", () => {
  const words = JSON.stringify([C.HELPERS, C.TEAMS, C.PLACES, C.WAYS, C.PRAISE, C.PHRASES]);
  expect(words).not.toMatch(/wheelchair|hijab|turban|skin|glasses|\bold\b|\blady\b|fireman|mailman|policeman/i);
});

test("five praise lines, one per p-<i> clip; a lean clip list with no repeats", () => {
  expect(C.PRAISE.length).toBe(5);
  unique(allClips());
  expect(allClips().length).toBeLessThan(110);
});

test("every clip has text for the device voices", async ({ page }) => {
  expect(await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips())).toEqual([]);
  expect(await page.evaluate(() => ["n-dentist", "h-letter", "where-busdriver", "at-community", "m-door", "who"].map(clipText))).toEqual([
    "My tooth hurts!", "the letter carrier", "Where does the bus driver work?", "We swim and play at the community centre!",
    "You held the door open!", "Who can help?"]);
});

test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("town-helpers", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("generated questions are always answerable, with only one right helper or place", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (let i = 0; i < 900; i++) {
      const q = makeQuestion(TYPES[i % 3]);
      if (new Set(q.choices).size !== q.choices.length) out.push(`${q.type}: a choice twice`);
      if (q.type === "me") { if (q.choices.length !== 4) out.push("me: 4 choices"); continue; }
      const h = helperOf(q.helper);
      if (q.type === "help") {
        if (q.choices.length !== 3) out.push(`${h.k}: 3 helpers`);
        if (q.choices[answerOf(q)] !== h.k) out.push(`${h.k}: answer`);
        if (q.choices.some((k) => h.not.includes(k))) out.push(`${h.k}: offers somebody who could also help`);
      } else {
        if (q.choices.length !== MAP_PLACES) out.push(`${h.k}: ${q.choices.length} places`);
        if (q.choices[answerOf(q)] !== h.place) out.push(`${h.k}: answer`);
        if (q.choices.some((k) => h.far.includes(k))) out.push(`${h.k}: offers a place they might work at too`);
      }
    }
    return [...new Set(out)];
  });
  expect(problems).toEqual([]);
});

test("All mixes the three games; no helper comes back within a round of 5", async ({ page }) => {
  const r = await page.evaluate(() => {
    mode = "all"; roundSize = 5; newGame();
    const all = deck.map((q) => q.type);
    mode = "help"; newGame();
    const help = deck.map((q) => q.helper);
    mode = "place"; newGame();
    return { all, help, place: deck.map((q) => q.helper) };
  });
  expect(new Set(r.all)).toEqual(new Set(["help", "place", "me"]));
  unique(r.help);
  unique(r.place);
});
