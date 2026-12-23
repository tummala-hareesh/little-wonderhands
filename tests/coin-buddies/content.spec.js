// Content-table integrity and question generation for Coin Buddies.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { TABLES, allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "coin-buddies");
  C = await page.evaluate((names) => Object.fromEntries([...names, "CLIPS_RECORDED"].map((n) => [n, eval(n)])), TABLES);
});

const allClips = () => sharedAllClips(C);

test("the five Canadian coins in order of value, each with its number and real relative size", () => {
  expect(C.COINS.map((c) => [c.k, c.v, c.label])).toEqual([
    ["nickel", 5, "5¢"], ["dime", 10, "10¢"], ["quarter", 25, "25¢"], ["loonie", 100, "$1"], ["toonie", 200, "$2"],
  ]);
  const mm = Object.fromEntries(C.COINS.map((c) => [c.k, c.mm]));
  // the dime is the smallest coin but worth more than the nickel: the size is part of the lesson
  expect(mm.dime).toBeLessThan(mm.nickel);
  expect(mm.nickel).toBeLessThan(mm.quarter);
  expect(mm.quarter).toBeLessThan(mm.loonie);
  expect(mm.loonie).toBeLessThan(mm.toonie);
});

test("shop items have unique keys, a name and a picture emoji", () => {
  expect(C.ITEMS.length).toBeGreaterThanOrEqual(8);
  const keys = C.ITEMS.map((t) => t.k);
  expect(new Set(keys).size).toBe(keys.length);
  for (const t of C.ITEMS) {
    expect(t.k, JSON.stringify(t)).toMatch(/^[a-z]+$/);
    expect(t.one, t.k).toMatch(/^[a-z ]+$/);
    expect(t.e, t.k).toBeTruthy();
    expect(t.e, t.k).not.toMatch(/[A-Za-z0-9]/);
  }
});

test("amounts: whole dollars 1 to 10, cents 5 to 25 by fives; five praise lines", () => {
  expect(C.DOLLARS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(C.CENTS).toEqual([5, 10, 15, 20, 25]);
  expect(C.PRAISE.length).toBe(5);
});

test("every clip has text for the device voices, and the words are right", async ({ page }) => {
  const empty = await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips());
  expect(empty).toEqual([]);
  const texts = await page.evaluate(() => ["coin-loonie", "worth-dime", "worth-loonie", "worth-toonie", "d-1", "d-2", "c-25", "cost-apple"].map(clipText));
  expect(texts).toEqual(["loonie", "A dime is worth ten cents.", "A loonie is worth one dollar.", "A toonie is worth two dollars.",
    "one dollar", "two dollars", "twenty-five cents", "The apple costs"]);
});

test("money is written the Canadian way", async ({ page }) => {
  expect(await page.evaluate(() => [money(5), money(25), money(100), money(1000)])).toEqual(["5¢", "25¢", "$1", "$10"]);
  expect(await page.evaluate(() => COINS.map(worthText))).toEqual([
    "A nickel is worth 5¢.", "A dime is worth 10¢.", "A quarter is worth 25¢.", "A loonie is worth $1.", "A toonie is worth $2.",
  ]);
});

test("coins are simple drawings: the number on it, no pictures of real money, no outside files", async ({ page }) => {
  const art = await page.evaluate(() => COINS.map((c) => ({ k: c.k, label: c.label, svg: coinSVG(c, 100) })));
  for (const a of art) {
    expect(a.svg, a.k).toMatch(/^<svg /);
    expect(a.svg, a.k).toContain(`>${a.label}</text>`);
    expect(a.svg, a.k).not.toMatch(/<image|href=|url\(http/);
  }
  const widths = await page.evaluate(() => COINS.map((c) => Number(coinSVG(c, 100).match(/width="([\d.]+)"/)[1])));
  const mm = C.COINS.map((c) => c.mm);
  widths.forEach((w, i) => expect(w / 100).toBeCloseTo(mm[i] / Math.max(...mm), 2));
});

// Recorded clips are the product; until both voices are recorded the built-in voices use the device
// voice. CLIPS_RECORDED must say which: true needs every clip, and a full set means flip it to true.
test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("coin-buddies", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("generated questions are always answerable, for every mode and level", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    const val = (k) => COINS.find((c) => c.k === k).v;
    for (const m of ["name", "more", "shop", "all"]) {
      for (const l of ["easy", "medium", "hard"]) {
        mode = m; level = l;
        const seen = new Set();
        for (let i = 0; i < 400; i++) {
          const q = makeQuestion();
          const tag = `${m}/${l} ${q.type}`;
          seen.add(q.type);
          if (m !== "all" && q.type !== m) out.push(`${tag}: wrong type`);
          if (q.type === "name") {
            if (q.choices.length !== 3) out.push(`${tag}: ${q.choices.length} choices`);
            if (new Set(q.choices).size !== q.choices.length) out.push(`${tag}: duplicate choices`);
            if (!q.choices.includes(q.answer)) out.push(`${tag}: answer missing`);
          } else if (q.type === "more") {
            const n = l === "easy" ? 2 : 3;
            if (q.choices.length !== n) out.push(`${tag}: ${q.choices.length} coins`);
            if (new Set(q.choices).size !== q.choices.length) out.push(`${tag}: duplicate coins`);
            if (q.answer !== q.choices.reduce((a, b) => (val(a) > val(b) ? a : b))) out.push(`${tag}: answer is not the most`);
          } else if (q.type === "purse") {
            const total = q.coins.reduce((s, k) => s + val(k), 0);
            if (q.answer !== String(total) || !q.choices.includes(q.answer) || new Set(q.choices).size !== 3) out.push(`${tag}: ${q.coins} ${q.choices}`);
            if (q.choices.some((c) => !DOLLARS.includes(c / 100)) || !q.coins.includes("loonie") || !q.coins.includes("toonie")) out.push(`${tag}: amounts ${q.choices}`);
          } else {
            if (!ITEMS.includes(q.item)) out.push(`${tag}: unknown item`);
            if (q.price > q.max) out.push(`${tag}: price over the till's top`);
            if (q.price % Math.min(...q.tray.map(val))) out.push(`${tag}: can't be paid`);
            if (q.max >= 100 ? !DOLLARS.includes(q.max / 100) : !CENTS.includes(q.max)) out.push(`${tag}: no clip for the top`);
            if (l === "easy" && (q.tray.join() !== "loonie" || q.price < 100 || q.price > 500)) out.push(`${tag}: little shop ${q.price}`);
            if (l !== "easy") {
              const dollars = q.tray.join() === "loonie,toonie" && q.price >= 200 && q.price <= 1000 && q.price % 100 === 0;
              const cents = q.tray.join() === "nickel,dime,quarter" && q.price >= 10 && q.price <= 25 && q.price % 5 === 0;
              if (!dollars && !cents) out.push(`${tag}: big shop ${q.tray} ${q.price}`);
            }
          }
        }
        if (m === "all" && seen.size !== 3) out.push(`all/${l}: only ${[...seen]}`);
      }
    }
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});
