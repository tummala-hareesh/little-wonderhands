// Content-table integrity and question generation for Number Pals.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { TABLES, allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "number-pals");
  C = await page.evaluate((names) => Object.fromEntries([...names, "CLIPS_RECORDED"].map((n) => [n, eval(n)])), TABLES);
});

const allClips = () => sharedAllClips(C);

test("numbers are 1 to 20 in order, each with its UPPERCASE word", () => {
  expect(C.NUMBERS.map((x) => x.n)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  expect(C.NUMBERS.map((x) => x.w)).toEqual(["ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN",
    "ELEVEN", "TWELVE", "THIRTEEN", "FOURTEEN", "FIFTEEN", "SIXTEEN", "SEVENTEEN", "EIGHTEEN", "NINETEEN", "TWENTY"]);
  for (const x of C.NUMBERS) expect(x.w).toMatch(/^[A-Z]{3,9}$/);
});

test("friends to share with have unique keys, a name and a picture emoji", () => {
  expect(C.FRIENDS.length).toBeGreaterThanOrEqual(3);
  expect(new Set(C.FRIENDS.map((f) => f.k)).size).toBe(C.FRIENDS.length);
  for (const f of C.FRIENDS) {
    expect(f.k).toMatch(/^[a-z]+$/);
    expect(f.name, f.k).toBeTruthy();
    expect(f.e, f.k).toBeTruthy();
  }
});

test("the new prompts have their words", async ({ page }) => {
  const texts = await page.evaluate(() => ["n-11", "n-20", "and-one-more", "take-one-away", "how-many-now", "share", "with-2", "with-3", "each", "make-fair"].map(clipText));
  expect(texts).toEqual(["eleven", "twenty", "and one more!", "take one away!", "How many now?", "Share", "with two friends", "with three friends", "each!", "Let's make it fair! Each friend gets the same."]);
});

test("things have unique keys, a singular and plural name, and an emoji", () => {
  expect(C.THINGS.length).toBeGreaterThanOrEqual(8);
  const keys = C.THINGS.map((t) => t.k);
  expect(new Set(keys).size).toBe(keys.length);
  for (const t of C.THINGS) {
    expect(t.k, JSON.stringify(t)).toMatch(/^[a-z]+$/);
    expect(t.one, t.k).toBeTruthy();
    expect(t.many, t.k).toBeTruthy();
    expect(t.e, t.k).toBeTruthy();
  }
});

test("five praise lines, one per p-<i> clip", () => {
  expect(C.PRAISE.length).toBe(5);
});

test("every clip has text for the device voices", async ({ page }) => {
  const empty = await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips());
  expect(empty).toEqual([]);
  const texts = await page.evaluate(() => [clipText("n-3"), clipText("thing-bug-one"), clipText("thing-fish-many"), clipText("p-0")]);
  expect(texts).toEqual(["three", "bug", "fish", C_PRAISE0()]);
  function C_PRAISE0() { return C.PRAISE[0]; }
});

// Recorded clips are the product; until both voices are recorded the built-in voices use the device
// voice. CLIPS_RECORDED must say which: true needs every clip, and a full set means flip it to true.
test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("number-pals", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("generated questions are always answerable, for every mode and range", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (const m of ["how", "show", "mix"]) {
      for (const r of [5, 10, 20]) {
        mode = m; rangeMax = r;
        const seen = new Set();
        for (let i = 0; i < 400; i++) {
          const q = makeQuestion();
          const tag = `${m}/${r} ${q.type} ${q.n}`;
          seen.add(q.type);
          if (m !== "mix" && q.type !== m) out.push(`${tag}: wrong type`);
          if (q.type !== "how" && q.type !== "show") continue; // checked in their own tests below
          if (!(q.n >= 1 && q.n <= r)) out.push(`${tag}: out of range`);
          if (!THINGS.includes(q.thing)) out.push(`${tag}: unknown thing`);
          // teen numbers show a ten bar plus ones; 10 and under never do
          if (!!q.bar !== q.n > 10) out.push(`${tag}: bar ${q.bar}`);
          if (q.type === "how") {
            if (q.choices.length !== CHOICES) out.push(`${tag}: ${q.choices.length} choices`);
            if (new Set(q.choices).size !== q.choices.length) out.push(`${tag}: duplicate choices`);
            if (!q.choices.includes(q.n)) out.push(`${tag}: answer missing`);
            if (q.choices.some((c) => c < 1 || c > r)) out.push(`${tag}: choice out of range`);
            if (q.choices.join() !== [...q.choices].sort((a, b) => a - b).join()) out.push(`${tag}: not in order`);
          } else {
            const ones = q.pool - (q.bar ? 1 : 0), total = ones + (q.bar ? 10 : 0);
            if (!(total >= q.n && ones <= 10 && ones >= 1)) out.push(`${tag}: pool ${q.pool}`);
            if (q.n <= 10 && q.pool !== Math.min(10, q.n + 3)) out.push(`${tag}: pool ${q.pool} changed`);
          }
        }
        if (m === "mix" && seen.size !== MIX.length) out.push(`mix/${r}: only ${[...seen]}`);
      }
    }
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});

test("More, less questions: 1, 2 or 3 more or fewer (2 and 3 only within 10), answer and start among the choices", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (const r of [5, 10, 20]) {
      mode = "more"; rangeMax = r;
      const dirs = new Set(), steps = new Set();
      for (let i = 0; i < 400; i++) {
        const q = makeQuestion();
        const tag = `more/${r} ${q.from}${q.dir > 0 ? "+" : "-"}${q.by}=${q.n}`;
        dirs.add(q.dir); steps.add(q.by);
        if (q.by > 1 && Math.max(q.n, q.from) > 10) out.push(`${tag}: by ${q.by} over 10`);
        if (q.type !== "more") out.push(`${tag}: type ${q.type}`);
        if (q.n !== q.from + q.dir * q.by || Math.abs(q.dir) !== 1 || !STEPS[q.by]) out.push(`${tag}: sum`);
        if (!(q.n >= 1 && q.n <= r && q.from >= 1 && q.from <= r)) out.push(`${tag}: out of range`);
        if (!!q.bar !== Math.max(q.n, q.from) > 10) out.push(`${tag}: bar ${q.bar}`);
        if (q.choices.length !== CHOICES || new Set(q.choices).size !== CHOICES) out.push(`${tag}: choices ${q.choices}`);
        if (!q.choices.includes(q.n) || !q.choices.includes(q.from)) out.push(`${tag}: choices ${q.choices}`);
        if (q.choices.some((c) => c < 1 || c > r)) out.push(`${tag}: choice out of range`);
        if (q.choices.join() !== [...q.choices].sort((a, b) => a - b).join()) out.push(`${tag}: not in order`);
      }
      if (steps.size !== 3) out.push(`more/${r}: only by ${[...steps]}`);
      if (dirs.size !== 2) out.push(`more/${r}: only ${[...dirs]}`);
    }
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});

test("Share questions split evenly between 2 or 3 friends, never more than 10 things", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (const r of [5, 10, 20]) {
      mode = "share"; rangeMax = r;
      const friends = new Set();
      for (let i = 0; i < 400; i++) {
        const q = makeQuestion();
        const tag = `share/${r} ${q.n}/${q.friends}`;
        friends.add(q.friends);
        if (q.type !== "share") out.push(`${tag}: type`);
        if (![2, 3].includes(q.friends)) out.push(`${tag}: friends`);
        if (!(q.each >= 1) || q.n !== q.each * q.friends) out.push(`${tag}: each ${q.each}`);
        if (q.n > Math.min(r, 10)) out.push(`${tag}: too many`);
      }
      if (r >= 10 && friends.size !== 2) out.push(`share/${r}: only ${[...friends]} friends`);
    }
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});

test("shown text uses the singular for 1 and the plural otherwise, for every thing", async ({ page }) => {
  const lines = await page.evaluate(() => {
    const out = [];
    for (const t of THINGS) {
      for (const n of [1, 2]) {
        deck = [{ type: "show", n, thing: t, pool: n + 3 }];
        states = [freshState()];
        index = 0;
        renderQuestion();
        const ask = document.getElementById("prompt").textContent;
        states[0].solved = true;
        renderQuestion();
        out.push({ t: t.k, n, ask, done: document.getElementById("prompt").textContent, one: t.one, many: t.many });
      }
    }
    return out;
  });
  for (const l of lines) {
    const word = l.n === 1 ? l.one : l.many;
    expect(l.ask, l.t).toBe(`Show me ${l.n} ${word}`);
    expect(l.done, l.t).toBe(`${l.n} ${word}!`);
  }
});
