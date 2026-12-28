// Paper Pals' models: every fold is one real paper can make, and every question has one clear answer.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { TABLES, allClips } = require("./clips");

test.skip(({ isMobile }) => isMobile, "content checks don't depend on the device; run once");

let C;
test.beforeEach(async ({ page }) => {
  await openApp(page, "paper-pals", { seed: 5 });
  C = await page.evaluate((names) => Object.fromEntries([...names, "CLIPS_RECORDED", "LEVELS"].map((n) => [n, eval(n)])), TABLES);
});

test("models: three or more a level, easy ones have the fewest steps, words are short and name no scissors or glue", () => {
  const keys = C.MODELS.map((m) => m.k);
  expect(new Set(keys).size).toBe(keys.length);
  const steps = (l) => C.MODELS.filter((m) => m.level === l).map((m) => m.steps.length);
  for (const l of Object.keys(C.LEVELS)) expect(steps(l).length, l).toBeGreaterThanOrEqual(3);
  expect(Math.max(...steps("easy"))).toBeLessThanOrEqual(4);
  expect(Math.max(...steps("medium"))).toBeLessThanOrEqual(6);
  expect(Math.max(...steps("hard"))).toBeLessThanOrEqual(8);
  for (const m of C.MODELS) for (const s of m.steps) {
    expect(s.say, m.k).toMatch(/^[A-Z][^.!]*[.!]( [A-Z][^.!]*[.!])?$/);
    expect(s.say.split(" ").length, s.say).toBeLessThanOrEqual(14);
    expect(s.say).not.toMatch(/scissor|\bcut\b|glue|staple|wrong/i);
  }
});

test("paper stays paper: a fold never makes or loses any, and every fold moves some", async ({ page }) => {
  const bad = await page.evaluate(() => {
    const out = [], size = (p) => p.reduce((n, a) => n + area(a.p), 0);
    for (const m of MODELS) {
      const whole = size(startPaper(m));
      m.steps.forEach((s, i) => s.f.forEach((f, j) => {
        const r = fold(paperAt(m, i, j), f);
        if (Math.abs(size(r.paper) - whole) > 0.5) out.push(`${m.k} step ${i + 1}: ${size(r.paper).toFixed(1)} of ${whole}`);
        if (!r.before.length) out.push(`${m.k} step ${i + 1}, fold ${j + 1}: nothing moves`);
        // The dot the child taps sits on the edge of the paper that moves, and it isn't on the fold line.
        const near = (p) => p.some((a, k) => { const b = p[(k + 1) % p.length], dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((f.from[0] - a[0]) * dx + (f.from[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + u * dx - f.from[0], a[1] + u * dy - f.from[1]) < 4; });
        if (!f.turn && !r.before.some((a) => near(a.p))) out.push(`${m.k} step ${i + 1}, fold ${j + 1}: the dot is not on the moving part`);
      }));
    }
    return out;
  });
  expect(bad).toEqual([]);
});

test("the finished folds are the right shape on both sides", async ({ page }) => {
  // Same-on-both-sides models: the outline of the finished paper mirrors itself.
  const off = await page.evaluate(() => ["dog", "cat", "tulip", "cone", "bunny", "cup", "heart", "helmet", "chooser"].map((k) => {
    const m = modelOf(k), p = paperAt(m, m.steps.length), n = 40;
    let bad = 0, on = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n / 2; x++) {
      const at = (q) => p.some((a) => inside(a.p, q, (y + 0.37) * 100 / n));
      const a = at((x + 0.5) * 100 / n), b = at(100 - (x + 0.5) * 100 / n);
      if (a || b) { on++; if (a !== b) bad++; }
    }
    return [k, bad / on];
  }).filter(([, d]) => d > 0.03));
  expect(off).toEqual([]);
});

test("guesses: one right paper, and every paper offered looks clearly different", async ({ page }) => {
  const r = await page.evaluate(() => {
    const out = [], count = {};
    for (const m of MODELS) for (let n = 0; n < 12; n++) {
      const d = makeDeck(m.k), L = LEVELS[m.level], qs = d.filter(isGuess);
      count[m.k] = qs.length;
      if (qs.length !== L.guesses.length) out.push(`${m.k}: ${qs.length} guesses`);
      for (const q of qs) {
        const p = q.opts.map(([k, i]) => paperAt(modelOf(k), i)), right = paperAt(m, q.type === "after" ? q.s + 1 : q.s);
        if (p.length !== L.choices) out.push(`${m.k} step ${q.s}: ${p.length} choices`);
        if (differs(p[q.a], right) !== 0) out.push(`${m.k}: the answer isn't right`);
        p.forEach((a, i) => p.forEach((b, j) => { if (i < j && differs(a, b) < CLEAR) out.push(`${m.k} step ${q.s}: two papers look alike`); }));
        const at = d.indexOf(q), step = d.findIndex((x) => x.type === "fold" && x.s === q.s);
        if (q.type === "after" ? step !== at + 1 : step !== at - 1) out.push(`${m.k}: asked at the wrong time`);
      }
    }
    return out;
  });
  expect(r).toEqual([]);
});

test("every clip has words, and both voices have it", async ({ page }) => {
  const names = allClips(C);
  expect(await page.evaluate((n) => n.filter((x) => !clipText(x)), names)).toEqual([]);
  expect(await page.evaluate(() => ["made-dog", "made-cone", "made-plane", "s-cat-3"].map(clipText)))
    .toEqual(["You folded a dog!", "You folded an ice cream cone!", "You folded an airplane!", "Turn your paper over. Hello, cat!"]);
  const missing = missingClips("paper-pals", names);
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});
