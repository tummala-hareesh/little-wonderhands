// Content-table integrity for Story Steps: the stories, their questions and pictures, the make-a-story lines, clips.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { openApp, missingClips, APPS } = require("../helpers");
const { TABLES, allClips: sharedAllClips, wordKey } = require("./clips");

test.skip(({ isMobile }) => isMobile, "table checks don't depend on the device; run once");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "story-steps");
  C = await page.evaluate((names) => Object.fromEntries([...names, "MAKE_STEPS", "WORD_TIMES", "CLIPS_RECORDED"].map((n) => [n, eval(n)])), TABLES);
  C.scenes = await page.evaluate(() => Object.keys(SCENES));
  C.guesses = await page.evaluate(() => Object.fromEntries(Object.entries(GUESSES).map(([k, g]) => [k, g.say])));
});

const allClips = () => sharedAllClips(C);

test("five or six stories of 4 or 5 short pages, each with its own picture", () => {
  expect(C.STORIES.length).toBeGreaterThanOrEqual(5);
  expect(C.STORIES.length).toBeLessThanOrEqual(6);
  expect(new Set(C.STORIES.map((s) => s.id)).size).toBe(C.STORIES.length);
  const used = C.STORIES.flatMap((s) => s.pages.map((p) => p.scene));
  expect(new Set(used).size).toBe(used.length);
  expect([...used].sort()).toEqual([...C.scenes].sort());
  for (const s of C.STORIES) {
    expect(s.id).toMatch(/^[a-z]+$/); // clip names are split at the dashes
    expect(s.pages.length, s.id).toBeGreaterThanOrEqual(4);
    expect(s.pages.length, s.id).toBeLessThanOrEqual(5);
    expect(C.scenes, s.id).toContain(s.cover);
    for (const p of s.pages) {
      expect(p.t.split(" ").length, p.t).toBeLessThanOrEqual(12);
      expect(p.t, p.t).toMatch(/^[A-Z].*[.!?]$/);
      for (const w of p.t.split(" ")) expect(wordKey(w), p.t).not.toBe("");
    }
  }
});

test("every story has one new word that is on its page, explained", () => {
  for (const s of C.STORIES) {
    expect(s.pages[s.word.page].t.toLowerCase().split(" ").map(wordKey), s.id).toContain(s.word.w);
    expect(s.word.say, s.id).toMatch(/(means|is) /);
  }
});

test("every story asks how someone feels, what happens next and what happened first, in a sensible place", () => {
  for (const s of C.STORIES) {
    expect(s.asks.map((a) => a.type).sort(), s.id).toEqual(["feel", "next", "order"]);
    const after = Object.fromEntries(s.asks.map((a) => [a.type, a.after]));
    expect(after.next, `${s.id}: guess before the end`).toBeLessThan(s.pages.length);
    expect(after.order, `${s.id}: order at the end`).toBe(s.pages.length);
    expect(s.asks.map((a) => a.after), s.id).toEqual([...s.asks.map((a) => a.after)].sort());
    // feelings: the answer plus two clearly different faces; the reason names the feeling
    const faces = [s.feel.face, ...s.feel.not];
    expect(new Set(faces).size, s.id).toBe(3);
    for (const f of faces) expect(Object.keys(C.FACES), s.id).toContain(f);
    expect(faces.includes("scared") && faces.includes("surprised"), `${s.id}: scared and surprised look alike`).toBe(false);
    expect(s.feel.why, s.id).toContain(s.feel.face);
    // guesses and order
    expect(new Set(s.next).size, s.id).toBe(3);
    for (const g of s.next) expect(C.guesses[g], g).toBeTruthy();
    expect(s.order, s.id).toHaveLength(3);
    expect([...s.order].sort(), s.id).toEqual(s.order);
    expect(s.order.at(-1), s.id).toBeLessThan(s.pages.length);
    expect(new Set(s.order4).size, s.id).toBe(4);
    expect([...s.order4].sort(), s.id).toEqual(s.order4);
    expect(s.order4.at(-1), s.id).toBeLessThan(s.pages.length);
    // why: the page that shows it plus two that don't
    expect(s.cause.ask, s.id).toMatch(/^Why .*\?$/);
    expect(s.cause.why, s.id).toMatch(/^Because .*!$/);
    expect(new Set([s.cause.page, ...s.cause.not]).size, s.id).toBe(3);
    for (const p of [s.cause.page, ...s.cause.not]) expect(s.pages[p], s.id).toBeTruthy();
  }
});

test("a round reads every page once, in order, and never shows the pictures already in order", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (const s of STORIES) for (let i = 0; i < 60; i++) {
      const r = makeRound(s.id);
      if (r.flatMap((q) => q.lead).join() !== s.pages.map((_, j) => j).join()) out.push(`${s.id}: pages ${r.flatMap((q) => q.lead)}`);
      const o = r.find((q) => q.type === "order");
      if (o.opts.join() === s.order.join()) out.push(`${s.id}: in order already`);
      for (const q of r) if (new Set(q.opts).size !== 3) out.push(`${s.id}: ${q.type} choices`);
      if (!r.find((q) => q.type === "feel").opts.includes(s.feel.face)) out.push(`${s.id}: no right face`);
    }
    return [...new Set(out)];
  });
  expect(problems).toEqual([]);
});

test("make a story: four of each, and every mix draws three pictures", async ({ page }) => {
  expect(C.MAKE_STEPS).toEqual(["who", "where", "what"]);
  for (const k of C.MAKE_STEPS) {
    expect(C.MAKE[k], k).toHaveLength(4);
    for (const o of C.MAKE[k]) expect(o.t, o.k).toMatch(/^[A-Z].*[.!]$/);
  }
  const bad = await page.evaluate(() => {
    const out = [];
    for (const a of MAKE.who) for (const b of MAKE.where) for (const c of MAKE.what)
      for (const k of MAKE_STEPS) if (/undefined|NaN/.test(madePic({ who: a.k, where: b.k, what: c.k }, k))) out.push([a.k, b.k, c.k, k].join());
    return out;
  });
  expect(bad).toEqual([]);
});

test("every picture draws cleanly", async ({ page }) => {
  const bad = await page.evaluate(() => {
    const all = { ...SCENES, ...Object.fromEntries(Object.entries(GUESSES).map(([k, g]) => [k, g.draw])) };
    for (const n of Object.keys(PEOPLE)) for (const f of Object.keys(FACES)) all[n + f] = () => head(PEOPLE[n], f);
    return Object.entries(all).filter(([, f]) => {
      const s = f();
      return /undefined|NaN/.test(s) || new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${s}</svg>`, "image/svg+xml").querySelector("parsererror");
    }).map(([k]) => k);
  });
  expect(bad).toEqual([]);
});

test("child-facing words never say wrong or fail", () => {
  expect(C.PRAISE).toHaveLength(5);
  for (const t of [...C.PRAISE, ...Object.values(C.PHRASES)]) expect(t).not.toMatch(/\b(wrong|no|fail\w*|lost)\b/i);
});

test("every clip has text for the device voices", async ({ page }) => {
  expect(await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips())).toEqual([]);
  expect(await page.evaluate(() => ["s-mitten-1", "t-mitten", "w-snug", "f-sad", "who-fox", "p-0", "s-mitten-9"].map(clipText)))
    .toEqual(["Sam lost one red mitten.", "One Red Mitten.", "snug", "sad", "Once there was a brave little fox.", C.PRAISE[0], ""]);
});

test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("story-steps", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("no clip on disk is left over from an older story", () => {
  const names = new Set(allClips().map((n) => `${n}.wav`));
  for (const d of ["audio", "audio-m"]) {
    const dir = path.join(APPS, "story-steps", d);
    expect(fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => !names.has(f)) : [], d).toEqual([]);
  }
});

/** Length of a 16-bit mono 22050 Hz wav, in seconds. */
const seconds = (f) => (fs.statSync(f).size - 44) / 2 / 22050;

test("word times: every line that lights up has a start for each word, in order, inside its clip (both voices)", () => {
  const lines = [
    ...C.STORIES.flatMap((s) => s.pages.map((p, i) => [`s-${s.id}-${i + 1}`, p.t])),
    ...Object.entries(C.MAKE).flatMap(([k, l]) => l.map((o) => [`${k}-${o.k}`, o.t])),
  ];
  for (const [voice, dir] of [["girl", "audio"], ["boy", "audio-m"]]) {
    for (const [name, t] of lines) {
      const at = C.WORD_TIMES[voice][name];
      expect(at, `${voice} ${name}`).toHaveLength(t.split(" ").length);
      expect(at, `${voice} ${name}`).toEqual([...at].sort((a, b) => a - b));
      expect(at.at(-1), `${voice} ${name}`).toBeLessThan(seconds(path.join(APPS, "story-steps", dir, `${name}.wav`)));
    }
    expect(Object.keys(C.WORD_TIMES[voice]).sort()).toEqual(lines.map(([n]) => n).sort());
  }
});

test("wordAt: follows the word times, and without them guesses from the length of the words", async ({ page }) => {
  const r = await page.evaluate(() => {
    WORD_TIMES.girl["s-mitten-1"] = [0, 0.4, 0.8, 1.1, 1.4];
    const known = [0, 0.39, 0.4, 1.2, 9].map((t) => wordAt("s-mitten-1", "girl", t, 2));
    delete WORD_TIMES.girl["s-mitten-1"];
    const guess = Array.from({ length: 21 }, (_, i) => wordAt("s-mitten-1", "girl", i / 10, 2));
    return { known, guess, none: wordAt("s-mitten-1", "girl", 1, 0) };
  });
  expect(r.known).toEqual([0, 0, 1, 3, 4]);
  expect(r.guess[0]).toBe(0);
  expect(r.guess.at(-1)).toBe(4);
  expect(r.guess).toEqual([...r.guess].sort());
  expect(r.none).toBe(0);
});
