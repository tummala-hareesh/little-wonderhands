// Content-table integrity and question generation for Sorting Bears.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { TABLES, allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "sorting-bears");
  C = await page.evaluate((names) => Object.fromEntries([...names, "CLIPS_RECORDED", "MAX_COUNT"].map((n) => [n, eval(n)])), TABLES);
});

const allClips = () => sharedAllClips(C);

test("numbers are 1 to MAX_COUNT in order, with their words", () => {
  expect(C.MAX_COUNT).toBe(5);
  expect(C.NUMBERS.map((x) => x.n)).toEqual([1, 2, 3, 4, 5]);
  expect(C.NUMBERS.map((x) => x.w)).toEqual(["one", "two", "three", "four", "five"]);
});

test("two ways to sort, each with 3 bins that have a key, a name and a picture or colour", () => {
  expect(Object.keys(C.BINS).sort()).toEqual(["color", "kind"]);
  const keys = [];
  for (const by of Object.keys(C.BINS)) {
    expect(C.BINS[by].length, by).toBe(3);
    for (const b of C.BINS[by]) {
      keys.push(b.k);
      expect(b.k, JSON.stringify(b)).toMatch(/^[a-z]+$/);
      expect(b.name, b.k).toMatch(/^[A-Z][a-z ]+$/);
      expect(b.e || b.sw, `${b.k} has a picture or a swatch`).toBeTruthy();
      if (b.e) expect(b.e, b.k).not.toMatch(/[A-Za-z0-9]/);
    }
  }
  expect(new Set(keys).size).toBe(keys.length);
});

test("items have unique keys, a singular and plural name, a picture emoji and only known groups", () => {
  expect(C.ITEMS.length).toBeGreaterThanOrEqual(15);
  const keys = C.ITEMS.map((t) => t.k);
  expect(new Set(keys).size).toBe(keys.length);
  const pics = C.ITEMS.map((t) => t.e);
  expect(new Set(pics).size, "no two items share a picture").toBe(pics.length);
  for (const t of C.ITEMS) {
    expect(t.k, JSON.stringify(t)).toMatch(/^[a-z]+$/);
    expect(t.one, t.k).toMatch(/^[a-z ]+$/);
    expect(t.many, t.k).toMatch(/^[a-z ]+$/);
    expect(t.e, t.k).not.toMatch(/[A-Za-z0-9]/);
    for (const by of Object.keys(C.BINS)) {
      if (t[by] !== null) expect(C.BINS[by].map((b) => b.k), `${t.k}.${by}`).toContain(t[by]);
    }
  }
  // every bin has enough things to fill a sort (at least 4)
  for (const by of Object.keys(C.BINS)) for (const b of C.BINS[by]) {
    expect(C.ITEMS.filter((t) => t[by] === b.k).length, `${by} ${b.k}`).toBeGreaterThanOrEqual(4);
  }
  // a bin's picture is never one of the things sorted into it
  for (const b of C.BINS.kind) expect(pics, b.k).not.toContain(b.e);
});

test("five praise lines, one per p-<i> clip", () => {
  expect(C.PRAISE.length).toBe(5);
});

test("every clip has text for the device voices", async ({ page }) => {
  const empty = await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips());
  expect(empty).toEqual([]);
  const texts = await page.evaluate(() => [clipText("n-3"), clipText("i-apple-one"), clipText("i-fish-many"), clipText("b-red"), clipText("b-go")]);
  expect(texts).toEqual(["three", "apple", "fish", "red", "things that go"]);
});

test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("sorting-bears", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("Will it happen?: three answers, balanced events, each with a sentence, a reason and a picture", async ({ page }) => {
  expect(C.CHANCES.map((c) => c.k)).toEqual(["will", "might", "wont"]);
  const keys = C.EVENTS.map((e) => e.k);
  expect(new Set(keys).size).toBe(keys.length);
  for (const c of C.CHANCES) expect(C.EVENTS.filter((e) => e.ans === c.k).length, c.k).toBeGreaterThanOrEqual(4);
  for (const e of C.EVENTS) {
    expect(e.k).toMatch(/^[a-z]+$/);
    expect(C.CHANCES.map((c) => c.k), e.k).toContain(e.ans);
    expect(e.say, e.k).toMatch(/^[A-Z].* will .*\.$/);          // told as if it will happen; the child judges
    expect(e.say.split(" ").length, e.say).toBeLessThanOrEqual(13);
    expect(e.why, e.k).toMatch(/^[A-Z].*[.!]$/);
    // a "might" says both ways it can go; a "will" is always so
    if (e.ans === "might") expect(e.why, e.k).toMatch(/could .*,? or it could|Some days .* some days/);
    if (e.ans === "will") expect(e.why, e.k).toMatch(/always/);
    // nothing that depends on where in Canada, the season, or the child's own home
    expect(e.say, e.k).not.toMatch(/\b(rain|snow|sun|cold|hot|school|mom|dad|birthday|pet|leaves)\b/i);
  }
  expect(await page.evaluate(() => Object.keys(SCENES).sort())).toEqual([...keys].sort());
});

test("Will it happen?: a round never repeats an event and stays balanced", async ({ page }) => {
  const out = await page.evaluate(() => {
    const bad = [];
    mode = "chance";
    for (const n of [3, 5, 10]) for (let i = 0; i < 40; i++) {
      roundSize = n; newGame();
      const evs = deck.map((q) => q.ev);
      if (new Set(evs).size !== n) bad.push(`${n}: repeats`);
      const count = CHANCES.map((c) => evs.filter((k) => eventOf(k).ans === c.k).length);
      if (Math.max(...count) - Math.min(...count) > 1) bad.push(`${n}: ${count}`);
    }
    return bad;
  });
  expect(out).toEqual([]);
});

test("generated questions are always answerable, for every type", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (let i = 0; i < 600; i++) {
      const type = ["sort", "graph", "more"][i % 3];
      const q = makeQuestion(type);
      const tag = `${type} #${i}`;
      if (q.type !== type) out.push(`${tag}: type ${q.type}`);
      if (type === "sort") {
        const bins = BINS[q.by].map((b) => b.k);
        if (q.bins.length < 2 || q.bins.length > 3) out.push(`${tag}: ${q.bins.length} bins`);
        if (q.bins.some((b) => !bins.includes(b))) out.push(`${tag}: unknown bin`);
        if (q.items.length !== (q.then ? 4 : SORT_ITEMS)) out.push(`${tag}: ${q.items.length} items`);
        if (q.items.some((t) => !q.bins.includes(t[q.by]))) out.push(`${tag}: an item has no bin`);
        if (q.bins.some((b) => !q.items.some((t) => t[q.by] === b))) out.push(`${tag}: an empty bin`);
        if (new Set(q.items).size !== q.items.length) out.push(`${tag}: an item twice`);
      } else {
        if (q.cols.length < 2 || q.cols.length > 3) out.push(`${tag}: ${q.cols.length} columns`);
        if (new Set(q.cols.map((c) => c.k)).size !== q.cols.length) out.push(`${tag}: a column twice`);
        if (q.counts.length !== q.cols.length) out.push(`${tag}: counts`);
        if (q.counts.some((n) => n < 1 || n > MAX_COUNT)) out.push(`${tag}: count out of range`);
        if (type === "graph") {
          const tally = q.cols.map((_, c) => q.pile.filter((x) => x === c).length);
          if (tally.join() !== q.counts.join()) out.push(`${tag}: pile does not match counts`);
        } else {
          if (!["more", "fewer"].includes(q.ask)) out.push(`${tag}: ask ${q.ask}`);
          if (new Set(q.counts).size !== q.counts.length) out.push(`${tag}: a tie`);
          const want = q.ask === "more" ? Math.max(...q.counts) : Math.min(...q.counts);
          if (q.counts[answerOf(q)] !== want) out.push(`${tag}: answer`);
        }
      }
    }
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});

test("All mixes the four kinds of question in a round", async ({ page }) => {
  const types = await page.evaluate(() => { mode = "all"; roundSize = 5; newGame(); return deck.map((q) => q.type); });
  expect(new Set(types)).toEqual(new Set(["sort", "graph", "more", "chance"]));
});

test("shown text uses the singular for 1 and the plural otherwise, for every item", async ({ page }) => {
  const lines = await page.evaluate(() => {
    const out = [];
    for (const t of ITEMS) {
      const other = ITEMS.find((x) => x !== t);
      for (const n of [1, 2]) {
        for (const how of ["solved", "lost"]) {
          // the other column has fewer (0 for n = 1), so t always has more
          deck = [{ type: "more", ask: "more", cols: [other, t], counts: [n - 1, n] }];
          states = [freshState(deck[0])];
          index = 0;
          states[0][how] = true;
          renderQuestion();
          out.push({ t: t.k, n, how, msg: document.getElementById("msg").textContent, word: n === 1 ? t.one : t.many,
            prompt: document.getElementById("prompt").textContent });
        }
      }
    }
    return out;
  });
  for (const l of lines) {
    expect(l.prompt, l.t).toBe("Which has more?");
    if (l.how === "lost") expect(l.msg, l.t).toBe(`Here it is! ${l.n} ${l.word}!`);
    else expect(l.msg, l.t).toBe(`Yes! ${l.n} ${l.word}!`);
  }
});

test("Which has fewer / the most / the fewest are asked in good English", async ({ page }) => {
  const prompts = await page.evaluate(() => {
    const [a, b, c] = ITEMS;
    return [["more", 2], ["fewer", 2], ["more", 3], ["fewer", 3]].map(([ask, k]) => {
      deck = [{ type: "more", ask, cols: [a, b, c].slice(0, k), counts: [1, 2, 3].slice(0, k) }];
      states = [freshState(deck[0])]; index = 0;
      renderQuestion();
      return document.getElementById("prompt").textContent;
    });
  });
  expect(prompts).toEqual(["Which has more?", "Which has fewer?", "Which has the most?", "Which has the fewest?"]);
});
