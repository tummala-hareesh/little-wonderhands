// Content-table integrity and question generation for Nature Keepers.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { TABLES, allClips: sharedAllClips } = require("./clips");

test.skip(({ isMobile }) => isMobile, "content checks don't depend on the device; run once");

let C;
test.beforeEach(async ({ page }) => {
  await openApp(page, "nature-keepers");
  C = await page.evaluate((names) => Object.fromEntries([...names, "CLIPS_RECORDED", "EMOJI", "DRAWN", "FIX_ART", "POND_SPOTS"].map((n) => [n, eval(n)])), TABLES);
});
const allClips = () => sharedAllClips(C);
const uniqueKeys = (rows) => {
  const ks = rows.map((r) => r.k);
  expect(new Set(ks).size).toBe(ks.length);
  for (const k of ks) expect(k).toMatch(/^[a-z]+$/);
};

test("things to sort: a picture, an article, a clue that fits, enough of each kind at both levels", () => {
  uniqueKeys(C.ITEMS);
  for (const t of C.ITEMS) {
    expect(t.say, t.k).toMatch(/^an? [a-z ]+$/);
    expect(/^an [aeiou]|^a [^aeiou]/.test(t.say), t.say).toBe(true);
    expect(C.WHY[t.why], t.k).toBeTruthy();
    expect(["animal", "people", "plant", "seed"].includes(t.why), `${t.k}'s clue matches`).toBe(t.alive);
  }
  for (const alive of [true, false]) {
    expect(C.ITEMS.filter((t) => t.alive === alive && !t.big).length).toBeGreaterThanOrEqual(3);
    expect(C.ITEMS.filter((t) => t.alive === alive && t.big).length).toBeGreaterThanOrEqual(2);
  }
  // muddled things a young child can't settle by the clues
  for (const k of ["fire", "cloud", "apple", "leaf", "sun", "river"]) expect(C.ITEMS.map((t) => t.k)).not.toContain(k);
});

test("every picture named in a table is an emoji or a drawing", () => {
  const known = [...Object.keys(C.EMOJI), ...Object.keys(C.DRAWN)];
  expect(new Set(known).size, "no key is both").toBe(known.length);
  for (const x of [...C.ITEMS, ...C.NATURE]) expect(known, x.k).toContain(x.k);
  for (const e of Object.values(C.EMOJI)) expect(e).not.toMatch(/[A-Za-z0-9]/);
});

test("pond events: a change, why it matters, who it matters to (in the pond), a picture of what helps", () => {
  uniqueKeys(C.EVENTS);
  expect(C.EVENTS.length).toBeGreaterThanOrEqual(4);
  for (const e of C.EVENTS) {
    for (const f of ["ev", "why", "done"]) expect(e[f], `${e.k}.${f}`).toMatch(/^[A-Z].*[.!]$/);
    expect(e.fix, e.k).toMatch(/^[A-Z][A-Za-z -]+$/);
    expect(C.FIX_ART[e.k], e.k).toBeTruthy();
    expect(e.who.length, e.k).toBeGreaterThan(0);
    for (const w of e.who) expect(Object.keys(C.POND_SPOTS), e.k).toContain(w);
  }
});

test("every ringed animal is in the pond picture, and helping changes the picture and takes the rings away", async ({ page }) => {
  const rows = await page.evaluate(() => EVENTS.map((e) => {
    const before = pond({ what: e.k, animals: true, ring: e.who }), after = pond({ what: e.k, fixed: true, animals: true });
    return { k: e.k, who: e.who, changed: before !== after, rings: (before.match(/class="ring"/g) || []).length, after: (after.match(/class="ring"/g) || []).length,
      seen: e.who.every((w) => before.includes(`data-animal="${w}"`) && after.includes(`data-animal="${w}"`)) };
  }));
  for (const r of rows) expect(r, r.k).toEqual({ ...r, changed: true, seen: true, rings: r.who.length, after: 0 });
});

test("homes: five places, and nothing is listed as both living in a place and only near it", () => {
  uniqueKeys(C.PLACES);
  uniqueKeys(C.NATURE);
  const places = C.PLACES.map((p) => p.k);
  expect(places.sort()).toEqual(["forest", "park", "pond", "shore", "tundra"]);
  for (const n of C.NATURE) {
    expect(n.homes.length, n.k).toBeGreaterThan(0);
    for (const p of [...n.homes, ...n.near]) expect(places, n.k).toContain(p);
    expect(n.homes.filter((p) => n.near.includes(p)), n.k).toEqual([]);
    if (n.ask) {
      expect(n.me, n.k).toMatch(/^I'm an? [A-Za-z -]+\.$/);
      expect(places.filter((p) => !n.homes.includes(p) && !n.near.includes(p)).length, `${n.k} has 2 wrong places to offer`).toBeGreaterThanOrEqual(2);
    }
  }
  for (const p of places) expect(C.NATURE.some((n) => n.ask && n.homes.includes(p)), `someone lives in ${p}`).toBe(true);
});

test("the animal two places share is drawn in both pictures; frogs are never a wrong answer with the tundra", async ({ page }) => {
  const out = await page.evaluate(() => {
    level = "medium"; const bad = [];
    for (const s of SHARES) {
      deck = [{ type: "share", s: s.k, opts: ["swing", "crab", s.thing], a: 2 }]; states = deck.map(freshState); index = 0; renderQuestion();
      const plain = [s.a, s.b].map((k) => { const d = document.createElement("div"); d.innerHTML = scene(k); return d.innerHTML.length; });
      [...document.querySelectorAll("#stage .pic")].forEach((p, i) => { if (!["tree", "water"].includes(s.thing) && p.innerHTML.length <= plain[i]) bad.push(`${s.k} ${i}`); });
    }
    for (let i = 0; i < 300; i++) { const q = makeQuestion("share"); if (q.s === "geese" && q.opts.includes("frog")) bad.push("frog with geese"); }
    return bad;
  });
  expect(out).toEqual([]);
});

test("what both places have really lives in both", () => {
  uniqueKeys(C.SHARES);
  for (const s of C.SHARES) {
    const n = C.NATURE.find((x) => x.k === s.thing);
    expect(n.thing, s.k).toBe(true);
    expect(n.homes, s.k).toEqual(expect.arrayContaining([s.a, s.b]));
    expect(s.say, s.k).toMatch(/^Both have /);
  }
});

test("every clip has text, and the list stays lean", async ({ page }) => {
  expect(await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips())).toEqual([]);
  expect(await page.evaluate(() => ["i-frog", "why-seed", "ev-dog", "ew-dog", "fix-dog", "pl-shore", "me-fox", "t-goose", "both-ducks", "p-9", "i-nope"].map(clipText)))
    .toEqual(["a frog", C.WHY.seed, "A dog is chasing the ducks!", "Scared ducks can leave their nests.", "Keep the dog on a leash", "the seashore", "I'm an Arctic fox.", "Canada geese", "Both have ducks!", "", ""]);
  expect(allClips().length).toBeLessThanOrEqual(140);
});

test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("nature-keepers", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("generated questions are always answerable, with one right answer, at both levels", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (let i = 0; i < 800; i++) {
      level = i % 2 ? "medium" : "easy";
      const type = ["alive", "pond", "home", "share"][(i >> 1) % 4], q = makeQuestion(type), tag = `${level} ${JSON.stringify(q)}`;
      if (type === "alive") {
        const ts = q.items.map(itemOf), half = SORT_ITEMS[level] / 2;
        if (ts.filter((t) => t.alive).length !== half || ts.length !== half * 2) out.push(`${tag}: uneven`);
        if (new Set(q.items).size !== q.items.length) out.push(`${tag}: twice`);
        if (level === "easy" && ts.some((t) => t.big)) out.push(`${tag}: too hard`);
        continue;
      }
      if (q.opts.length !== CHOICES[level] || new Set(q.opts).size !== q.opts.length) out.push(`${tag}: choices`);
      const ok = q.opts.filter((k) => type === "pond" ? k === q.ev : type === "home" ? mayBeIn(natureOf(q.who), k)
        : mayBeIn(natureOf(k), shareOf(q.s).a) && mayBeIn(natureOf(k), shareOf(q.s).b));
      if (ok.length !== 1 || ok[0] !== q.opts[q.a]) out.push(`${tag}: right answers ${ok}`);
    }
    return out.slice(0, 10);
  });
  expect(problems).toEqual([]);
});

test("All mixes the three games in a round, and a round has no repeats while there is something new", async ({ page }) => {
  const r = await page.evaluate(() => {
    const kinds = new Set();
    for (let i = 0; i < 20; i++) { mode = "all"; roundSize = 6; newGame(); const t = deck.map((q) => q.type); if (!["alive", "pond", "home", "share"].every((x) => t.includes(x))) return "missing a kind"; t.forEach((x) => kinds.add(x)); }
    mode = "pond"; roundSize = 4; newGame();
    return [kinds.size, new Set(deck.map((q) => q.ev)).size];
  });
  expect(r).toEqual([4, 4]);
});
