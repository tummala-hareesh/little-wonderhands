// Content-table integrity, wording and question generation for Measure Mates.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "measure-mates");
  C = await page.evaluate(() => ({ COMPARE, LENGTHS, CONTAINERS, WEIGHTS, AREAS, AREA_SIZES, RUG_PAIRS, MAX_TILES, COLOURS, PRAISE, PHRASES, DEVICE_PHRASES, CLIPS_RECORDED }));
});

/** Every clip name the game can play, derived from the content tables (shared with tools/voices). */
const allClips = () => sharedAllClips(C);

test("four ways to measure, each asked both ways (more and less)", () => {
  expect(C.COMPARE.map((c) => c.k)).toEqual(["longer", "shorter", "heavier", "lighter", "more", "less", "covermore", "coverless"]);
  for (const type of ["length", "mass", "capacity", "area"]) {
    const cs = C.COMPARE.filter((c) => c.type === type);
    expect(cs.map((c) => c.more), type).toEqual([true, false]);
  }
  for (const c of C.COMPARE) {
    expect(c.q, c.k).toMatch(/^Which one (is|holds|covers) [a-z]+\?$/);
    expect(c.q, c.k).toContain({ capacity: `holds ${c.k}`, area: `covers ${c.k.slice(5)}` }[c.type] || `is ${c.k}`);
    expect(c.why, c.k).toMatch(/^[A-Z][^!?]*\.$/);
    // mass names the thing first ("The rock" + "is heavier!"); the others point at it ("This one is longer!")
    if (c.type === "mass") expect(c.a, c.k).toBe(`is ${c.k}!`);
    else expect(c.a, c.k).toMatch(/^This one (is|holds|covers) [a-z]+!$/);
  }
});

test("things to line up and containers to fill: unique keys and names", () => {
  for (const table of [C.LENGTHS, C.CONTAINERS, C.AREAS, C.COLOURS]) {
    const keys = table.map((x) => x.k);
    expect(new Set(keys).size).toBe(keys.length);
    for (const x of table) expect(x.k).toMatch(/^[a-z]+$/);
  }
  expect(C.LENGTHS.length).toBeGreaterThanOrEqual(3);
  expect(C.CONTAINERS.length).toBeGreaterThanOrEqual(3);
  expect(C.COLOURS.length).toBeGreaterThanOrEqual(3); // three in a row on Medium
  for (const x of [...C.LENGTHS, ...C.CONTAINERS]) expect(x.say, x.k).toMatch(/^[a-z ]+$/);
  for (const x of C.COLOURS) expect(x.c, x.k).toMatch(/^#[0-9a-f]{6}$/);
});

test("rugs for Medium fit the screen, can be counted, and the longer one does not always cover more", () => {
  const longerCovers = C.RUG_PAIRS.map((pair) => {
    const [[aw, ah], [bw, bh]] = pair;
    const [a, b] = [aw * ah, bw * bh];
    expect(a, JSON.stringify(pair)).not.toBe(b);
    expect(aw, "never the same length").not.toBe(bw);
    expect(Math.max(a, b)).toBeLessThanOrEqual(C.MAX_TILES);
    expect(Math.max(aw, bw)).toBeLessThanOrEqual(6);
    expect(aw + bw).toBeLessThanOrEqual(9);
    expect(ah + bh).toBeLessThanOrEqual(5);
    return aw > bw === a > b;
  });
  expect(longerCovers).toContain(true);
  expect(longerCovers).toContain(false);
});

test("see-saw things: unique keys, a picture, a name and a weight", () => {
  const keys = C.WEIGHTS.map((w) => w.k);
  expect(new Set(keys).size).toBe(keys.length);
  for (const w of C.WEIGHTS) {
    expect(w.k).toMatch(/^[a-z]+$/);
    expect(w.say, w.k).toMatch(/^[a-z ]+$/);
    expect(w.e, w.k).toBeTruthy();
    expect(w.e, w.k).not.toMatch(/[A-Za-z0-9]/);
    expect(w.g, w.k).toBeGreaterThan(0);
  }
  // emoji from Unicode ≤ 13 so older phones show them
  const newer = /[\u{1FAB7}-\u{1FAFF}\u{1F9AC}-\u{1F9AF}\u{1F6DD}-\u{1F6DF}\u{1FAC3}-\u{1FAC5}\u{1FAD7}-\u{1FAD9}]/u;
  for (const w of C.WEIGHTS) expect(newer.test(w.e), `${w.k} ${w.e}`).toBe(false);
});

test("five praise lines, one per p-<i> clip; copy is never punitive", async ({ page }) => {
  expect(C.PRAISE.length).toBe(5);
  const lines = await page.evaluate((names) => names.map((n) => clipText(n)), allClips());
  for (const t of lines) expect(t).not.toMatch(/\bwrong\b|\bno\b|\bbad\b|\bfail/i);
});

test("every clip has text for the device voices", async ({ page }) => {
  const empty = await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips());
  expect(empty).toEqual([]);
  const texts = await page.evaluate(() => [clipText("q-longer"), clipText("a-heavier"), clipText("t-rock"), clipText("why-less")]);
  expect(texts).toEqual(["Which one is longer?", "is heavier!", "the rock", "It fills up first."]);
});

// Recorded clips are the product; until both voices are recorded the built-in voices use the device
// voice. CLIPS_RECORDED must say which: true needs every clip, and a full set means flip it to true.
test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("measure-mates", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("every clip the game can ask for is in the content tables", async ({ page }) => {
  const asked = await page.evaluate(() => {
    const out = new Set(["try-again", "here-it-is", "great"]);
    for (const lv of ["easy", "medium"]) {
      level = lv;
      for (const type of ["length", "mass", "capacity", "area"]) {
        for (let r = 0; r < 80; r++) {
          const q = makeQuestion(type);
          [...promptClips(q), ...answerClips(q)].filter(Boolean).forEach((c) => out.add(c));
        }
      }
    }
    PRAISE.forEach((_, i) => out.add(`p-${i}`));
    return [...out];
  });
  const known = new Set(allClips());
  expect(asked.filter((c) => !known.has(c))).toEqual([]);
});

test("generated rounds always have one clear answer, for every game, level and size", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (const lv of ["easy", "medium"]) {
      for (const m of ["length", "mass", "capacity", "area", "all"]) {
        for (const size of [3, 6, 9]) {
          for (let r = 0; r < 40; r++) {
            mode = m; level = lv;
            const d = makeDeck(size);
            if (d.length !== size) out.push(`${m}/${size}: ${d.length} questions`);
            if (m === "all") {
              // four games take turns: each comes up as often as the others, give or take one
              const types = d.map((q) => q.type);
              const n = ["length", "mass", "capacity", "area"].map((t) => types.filter((x) => x === t).length);
              if (Math.max(...n) - Math.min(...n) > 1) out.push(`all/${size}: not even (${types})`);
            }
            for (const q of d) {
              if (m !== "all" && q.type !== m) out.push(`${m}: got ${q.type}`);
              const c = COMPARE.find((x) => x.k === q.cmp);
              if (!c || c.type !== q.type) out.push(`${q.type}: bad compare ${q.cmp}`);
              const want = q.type === "mass" || q.type === "area" ? 2 : lv === "medium" ? 3 : 2;
              if (q.items.length !== want) out.push(`${lv}/${q.type}: ${q.items.length} things`);
              const vs = q.items.map((x) => x.v);
              if (new Set(vs).size !== vs.length) out.push(`${q.type}: two the same`);
              const best = c.more ? Math.max(...vs) : Math.min(...vs);
              if (q.answer !== vs.indexOf(best)) out.push(`${q.type}: answer is not the ${c.k} one`);
              // Easy: a big, easy difference; Medium: closer, but still plain to see
              const s = [...vs].sort((a, b) => a - b);
              for (let i = 1; i < s.length; i++) {
                if (q.type === "length" && s[i] - s[i - 1] < (lv === "medium" ? 1 : 3)) out.push(`length gap ${s}`);
                if (q.type === "capacity" && s[i] / s[i - 1] < (lv === "medium" ? 1.3 : 1.9)) out.push(`capacity ratio ${s}`);
                if (q.type === "area" && lv === "easy" && s[i] / s[i - 1] < 2.2) out.push(`area ratio ${s}`);
                if (q.type === "mass" && s[i] / s[i - 1] < (lv === "medium" ? 10 : 4)) out.push(`mass ratio ${q.items.map((x) => x.k)}`);
              }
              if (q.type === "area" && lv === "medium" && q.items.some((x) => x.v !== x.w * x.h)) out.push("area: tiles don't match");
              if (q.type !== "mass") {
                if (new Set(q.items.map((x) => x.k)).size !== 1) out.push(`${q.type}: mixed kinds`);
                if (new Set(q.items.map((x) => x.col)).size !== q.items.length) out.push(`${q.type}: same colour twice`);
              }
            }
          }
        }
      }
    }
    mode = "all"; level = "easy";
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});

test("answer lines are grammatical (The elephant is heavier! / This one holds more!)", async ({ page }) => {
  const lines = await page.evaluate(() => {
    const el = WEIGHTS.find((w) => w.k === "elephant"), fe = WEIGHTS.find((w) => w.k === "feather");
    const m = (cmp, items, answer) => answerText({ type: "mass", cmp, items, answer });
    return [
      m("heavier", [{ k: el.k, v: el.g }, { k: fe.k, v: fe.g }], 0),
      m("lighter", [{ k: el.k, v: el.g }, { k: fe.k, v: fe.g }], 1),
      answerText({ type: "capacity", cmp: "more", items: [], answer: 0 }),
      answerText({ type: "length", cmp: "shorter", items: [], answer: 0 }),
      answerText({ type: "area", cmp: "covermore", items: [{ s: 1 }], answer: 0 }),
      answerText({ type: "area", cmp: "coverless", items: [{ w: 5, h: 1 }], answer: 0 }),
    ];
  });
  expect(lines).toEqual([
    "The elephant is heavier! Its side of the see-saw goes down.",
    "The feather is lighter! Its side of the see-saw goes up.",
    "This one holds more! It takes more water to fill.",
    "This one is shorter! It stops first.",
    "This one covers more! The other one fits inside it.",
    "This one covers less! It takes fewer tiles.",
  ]);
});
