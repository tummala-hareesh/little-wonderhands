// Content-table integrity and question generation for Test It Lab.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { TABLES, allClips: sharedAllClips } = require("./clips");

test.skip(({ isMobile }) => isMobile, "content checks don't depend on the device; run once");

let C;
test.beforeEach(async ({ page }) => {
  await openApp(page, "test-it-lab");
  C = await page.evaluate((names) => Object.fromEntries([...names, "CLIPS_RECORDED", "EMOJI", "DRAWN", "BEARS"].map((n) => [n, eval(n)])), TABLES);
});
const allClips = () => sharedAllClips(C);
const uniqueKeys = (rows) => {
  const ks = rows.map((r) => r.k);
  expect(new Set(ks).size).toBe(ks.length);
  for (const k of ks) expect(k).toMatch(/^[a-z]+$/);
};

test("things to float: a picture, a full name with its article, enough that float and enough that sink", () => {
  uniqueKeys(C.THINGS);
  const known = [...Object.keys(C.EMOJI), ...Object.keys(C.DRAWN)];
  expect(new Set(known).size, "no key is both").toBe(known.length);
  for (const x of [...C.THINGS, ...C.SOAKERS]) expect(known, x.k).toContain(x.k);
  for (const e of Object.values(C.EMOJI)) expect(e).not.toMatch(/[A-Za-z0-9]/);
  for (const t of C.THINGS) {
    // "a whole apple", "a metal spoon": the words say which ordinary version the result is true for
    if (t.k !== "rock") expect(t.say, t.k).toMatch(/^(a [^aeiou]|an [aeiou]).* .+/);
    expect(typeof t.floats, t.k).toBe("boolean");
  }
  for (const f of [true, false]) expect(C.THINGS.filter((t) => t.floats === f).length).toBeGreaterThanOrEqual(5);
});

test("ramps: a fair test changes one thing, and the first lane really goes farther", () => {
  uniqueKeys(C.RACES);
  for (const r of C.RACES) {
    const [a, b] = r.lanes.map((k) => C.LANES[k]);
    const differs = ["deg", "bumps", "carpet"].filter((f) => (a[f] || 0) !== (b[f] || 0));
    expect(differs, r.k).toHaveLength(1);
    expect(a.go, r.k).toBeGreaterThan(b.go + 60);
    if (r.more) {
      const m = C.LANES[r.more];
      expect([m.bumps, m.carpet]).toEqual([undefined, undefined]);
      expect(a.go > m.go && m.go > b.go && a.deg > m.deg && m.deg > b.deg, r.k).toBe(true);
    }
  }
});

test("soakers and bridges: both kinds, and folded and rolled paper hold the same (never compared)", () => {
  uniqueKeys(C.SOAKERS);
  uniqueKeys(C.BRIDGES);
  for (const s of [true, false]) expect(C.SOAKERS.filter((m) => m.soaks === s).length).toBeGreaterThanOrEqual(2);
  expect(C.BRIDGES.map((b) => [b.k, b.holds])).toEqual([["flat", 1], ["fold", C.BEARS], ["tube", C.BEARS]]);
});

test("every clip has text, and the list stays lean", async ({ page }) => {
  expect(await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips())).toEqual([]);
  expect(await page.evaluate(() => ["i-apple", "r-steep", "m-foil", "b-fold", "fact-sink", "fact-rug", "o-float", "p-9", "i-nope"].map(clipText)))
    .toEqual(["a whole apple", "the steep ramp", "the foil", "the folded paper", C.FACTS.sink, C.RACES.find((r) => r.k === "rug").fact, "Float.", "", ""]);
  expect(allClips().length).toBeLessThanOrEqual(110);
});

test("no word says a guess was wrong", () => {
  const said = JSON.stringify([C.PHRASES, C.FACTS, C.RACES]);
  expect(said).not.toMatch(/wrong|incorrect|fail|oops|not right/i);
});

test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("test-it-lab", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("generated experiments have exactly one right answer, on Easy and Medium", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (let i = 0; i < 800; i++) {
      level = i % 2 ? "medium" : "easy";
      const type = TYPES[(i >> 1) % 4], q = makeQuestion(type), st = freshState(), tag = `${level} ${JSON.stringify(q)}`;
      if (type === "bridge") {
        if (optsOf(q, st).length !== 3) out.push(`${tag}: shapes`);
        for (const strong of ["fold", "tube"]) {
          const s2 = { ...freshState(), phase: "find", tested: [strong, "flat"] }, o = optsOf(q, s2);
          if (o[answerOf(q)] !== strong || !o.includes("flat") || o.length !== 2) out.push(`${tag}: ${o}`);
        }
        continue;
      }
      const o = optsOf(q, st);
      const n = type === "float" ? (level === "medium" ? 3 : 2) : type === "ramp" ? (level === "medium" && q.race === "steep" ? 3 : 2) : level === "medium" ? 3 : 2;
      if (o.length !== n || new Set(o).size !== n) out.push(`${tag}: choices`);
      const ok = o.filter((k) => type === "float" ? (q.ask ? thingOf(k).floats === (q.ask === "float") : (k === "float") === thingOf(q.items[0]).floats)
        : type === "ramp" ? LANES[k].go === Math.max(...o.map((x) => LANES[x].go)) : soakerOf(k).soaks);
      if (ok.length !== 1 || ok[0] !== o[answerOf(q)]) out.push(`${tag}: right answers ${ok}`);
    }
    return out.slice(0, 10);
  });
  expect(problems).toEqual([]);
});

test("the picture agrees with the table: floaters end above sinkers, cars stop in order, only soaked puddles shrink", async ({ page }) => {
  const r = await page.evaluate(() => {
    const show = (q) => { deck = [q]; states = [freshState()]; states[0].phase = "find"; index = 0; renderQuestion(); };
    const out = [];
    for (const a of THINGS.filter((t) => t.floats)) for (const b of THINGS.filter((t) => !t.floats)) {
      show({ type: "float", ask: "float", items: [a.k, b.k], opts: [a.k, b.k], a: 0 });
      const [x, y] = [...document.querySelectorAll(".drop")].map((g) => g.getBoundingClientRect());
      if (!(x.bottom < y.top + 20)) out.push(`${a.k} / ${b.k}`);
    }
    for (const race of RACES) {
      show({ type: "ramp", race: race.k, opts: race.lanes, a: 0 });
      const [x, y] = [...document.querySelectorAll(".car")].map((g) => g.getBoundingClientRect().right);
      const frame = document.querySelector(".frame").getBoundingClientRect().right;
      if (!(x > y + 20 && x <= frame)) out.push(`${race.k} ${x} ${y} ${frame}`);
    }
    for (const m of SOAKERS) {
      show({ type: "soak", opts: [m.k, "lid"], a: 0 });
      const [x, y] = [...document.querySelectorAll(".puddle")].map((g) => g.getBoundingClientRect().width);
      if ((x < y * 0.6) !== m.soaks) out.push(`${m.k} ${x} ${y}`);
    }
    return out;
  });
  expect(r).toEqual([]);
});

test("All mixes the four experiments in every round, and a round has no repeats while there is something new", async ({ page }) => {
  const r = await page.evaluate(() => {
    for (const n of [4, 6, 8]) for (let i = 0; i < 10; i++) {
      mode = "all"; roundSize = n; newGame();
      if (!TYPES.every((t) => deck.some((q) => q.type === t))) return `${n}: missing a kind`;
    }
    mode = "float"; roundSize = 8; newGame();
    return new Set(deck.map((q) => q.items[0])).size;
  });
  expect(r).toBe(8);
});
