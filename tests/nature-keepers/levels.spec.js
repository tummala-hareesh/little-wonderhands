// Nature Keepers: Easy | Medium | Hard. Hard puts a life in order, from seed to tree, and finds what a plant needs.
// Golden rules R1-R6, C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp } = require("../helpers");
const { TAP_GAP, said, clear, remembered, voices, fits } = require("../levels-kit");
const APP = "nature-keepers";

async function ask(page, ...qs) {
  await page.evaluate((qs) => { stopAudio(); deck = qs; states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0; }, qs);
}
const card = (page, k) => page.locator(`#choices .pick[data-k="${k}"]`);
const FROG = { type: "life", l: "frog", opts: ["frog2", "frog0", "frog3", "frog1"] };
const SUN = { type: "need", n: "sun", opts: ["socks", "sun", "water"], a: 1 };

remembered(APP, { first: "easy", only: ["life", "need"], note: "in order" });
voices(APP, ["life-first", "life-next", "life-again", "need-ask", "grow-maple", "st-frog0", "st-sunflower3", "ask-soil", "grew-soil", "n-room", "n-socks"]);

test("every level makes sound questions, and everything is drawn", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [];
    for (const l of LIVES) { if (l.steps.length !== 4) out.push(l.k); l.steps.forEach((_, i) => { if (!DRAWN[l.k + i] && !EMOJI[l.k + i]) out.push(`${l.k}${i}: no picture`); }); }
    for (const k of Object.keys(NEED_CARDS)) if (!DRAWN[k] && !EMOJI[k]) out.push(`${k}: no picture`);
    for (const n of NEEDS) if (!NEED_CARDS[n.k] || needScene(n.k, false) === needScene(n.k, true)) out.push(`${n.k}: scene`);
    for (const lv of ["easy", "medium", "hard"]) {
      level = lv; mode = "all"; roundSize = 8;
      const kinds = new Set();
      for (let i = 0; i < 40; i++) {
        newGame();
        for (const q of deck) {
          kinds.add(q.type === "share" ? "home" : q.type);
          if (q.type === "life" && q.opts.slice().sort().join() !== [0, 1, 2, 3].map((j) => q.l + j).join()) out.push(`life ${q.opts}`);
          if (q.type === "need") {
            const n = needOf(q.n);
            if (new Set(q.opts).size !== 3 || q.opts[q.a] !== q.n || q.opts.some((k) => n.not.includes(k))) out.push(`need ${q.n}: ${q.opts}`);
          }
        }
      }
      if ([...kinds].sort().join() !== [...LEVELS[lv].all].sort().join()) out.push(`${lv}: ${[...kinds]}`);
    }
    stopAudio();
    return [...new Set(out)].slice(0, 10);
  });
  expect(problems).toEqual([]);
});

test("a life in order: each step is said, and then it all starts again", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, FROG);
  await expect(page.locator("#prompt")).toHaveText("How does a frog grow up?");
  await card(page, "frog0").click();
  await expect(page.locator("#life .spot.in")).toHaveCount(1);
  await expect(card(page, "frog0")).toBeHidden();
  await expect.poll(() => said(page)).toEqual(["st-frog0", "life-next"]);
  for (const k of ["frog1", "frog2"]) { await page.waitForTimeout(TAP_GAP); await card(page, k).click(); }
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "frog3").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toContainText("And then it all starts again!");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["st-frog0", "st-frog1", "st-frog2", "st-frog3", "life-again"]);
});

test("a miss gives the step before; the second one locks and shows the whole life", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, FROG, SUN);
  await card(page, "frog0").click();
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "frog3").dblclick(); // a burst counts once
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await expect(page.locator("#msg")).toHaveText("Try again! First, there are eggs in the pond. What comes next?");
  await expect.poll(() => said(page)).toEqual(["try-again", "st-frog0", "life-next"]);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "frog2").click();
  await expect(page.locator("#life .spot.shown")).toHaveCount(4);
  await expect.poll(() => said(page)).toEqual(["here-it-is", "st-frog0", "st-frog1", "st-frog2", "st-frog3", "life-again"]);
  expect(await page.evaluate(() => [states[0].lost, states[0].solved])).toEqual([true, false]);
});

test("what a plant needs: the answers are named, a miss says the trouble again, the right one helps", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, SUN);
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["ask-sun", "need-ask", "n-socks", "n-sun", "n-water"]);
  await clear(page);
  await card(page, "water").click();
  await expect(page.locator("#msg")).toHaveText("Try again! The soil is wet, but the cupboard is dark.");
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "sun").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["grew-sun"]);
});

test("Help me and the keyboard put a life in order", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, APP, { seed: 5 });
  await ask(page, FROG);
  await page.locator("#hintBtn").click();
  await expect(card(page, "frog0")).toHaveClass(/hint/);
  for (const d of ["2", "4", "1", "3"]) { await page.keyboard.press(d); await page.waitForTimeout(TAP_GAP); }
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#next")).toBeFocused();
});

const put = (q, st = {}, msg) => async (page) => { await ask(page, q); await page.evaluate(([st, msg]) => { Object.assign(states[0], st); renderQuestion(); if (msg) document.getElementById("msg").textContent = msg; }, [st, msg]); };
const order = (l) => ({ type: "life", l, opts: [2, 0, 3, 1].map((i) => l + i) });
fits(APP, [
  ...["frog", "butterfly", "sunflower", "maple"].flatMap((l) => [{ name: `life-${l}`, set: put(order(l)) }, { name: `life-${l}-done`, set: put(order(l), { solved: true, placed: 4 }) }]),
  { name: "life-miss", set: put(FROG, { placed: 1, tries: 1, wrong: [2] }, "Try again! First, there are eggs in the pond. What comes next?") },
  ...["water", "sun", "room", "soil"].flatMap((n) => { const q = { type: "need", n, opts: ["sandwich", n, n === "water" ? "sun" : n === "sun" ? "soil" : "sun"], a: 1 }; return [{ name: `need-${n}`, set: put(q) }, { name: `need-${n}-done`, set: put(q, { solved: true }) }]; }),
], { parts: ["header", "#prompt", "#stage > *", "#msg", "#choices", ".buttons .btn", ".arrow"], targets: "#choices button:not(.used)" });
