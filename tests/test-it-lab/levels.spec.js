// Test It Lab: Easy | Medium | Hard. Hard spots what makes a test unfair, and fixes it (change only one thing).
// Never "Correct!" here. Golden rules R1-R6, C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp } = require("../helpers");
const { TAP_GAP, said, clear, remembered, voices, fits } = require("../levels-kit");
const APP = "test-it-lab";

async function ask(page, ...qs) {
  await page.evaluate((qs) => { stopAudio(); level = "hard"; deck = qs; states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0; }, qs);
}
const card = (page, k) => page.locator(`#choices .pick[data-k="${k}"]`);
const CAR = { type: "fair", f: "car", opts: ["push", "car", "floor"], a: 1 };
const WATER = { type: "fair", f: "water", opts: ["water", "size", "time"], a: 0 };

remembered(APP, { first: "easy", only: ["fair"], note: "Fair tests" });
voices(APP, ["what-else", "same-both", "fair-now", "want-ramps", "want-bridges", "c-car", "c-paper"]);

test("fair tests: one odd thing, two that are the same, and never what is being tested", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [];
    for (const x of FAIR) {
      if (new Set([x.odd, ...x.same]).size !== 3) out.push(`${x.k}: choices`);
      for (const k of [x.odd, ...x.same]) if (!ODDS[k] || !ODD_ART[k]) out.push(`${x.k}: ${k}`);
      if (!WANTS[x.want] || !(FACTS[x.fact] || raceOf(x.fact))) out.push(`${x.k}: words`);
      const q = { type: "fair", f: x.k };
      if (fairScene(q, false) === fairScene(q, true)) out.push(`${x.k}: picture`);
      const best = { ramps: (k) => LANES[k].go, floors: (k) => LANES[k].go, soak: (k) => +soakerOf(k).soaks, bridges: (k) => -bridgeOf(k).holds }[x.want];
      if (!(best(x.pair[0]) > best(x.pair[1]))) out.push(`${x.k}: pair`);
    }
    if (/correct/i.test(JSON.stringify([PRAISE, PHRASES]))) out.push("Correct!");
    level = "hard"; mode = "all"; roundSize = 6;
    for (let i = 0; i < 30; i++) {
      newGame();
      if (deck.filter((q) => q.type === "fair").length !== 3) out.push("half are fair tests");
      if (new Set(deck.filter((q) => q.type === "fair").map((q) => q.f)).size !== 3) out.push("a fair test twice");
    }
    stopAudio();
    return [...new Set(out)];
  });
  expect(problems).toEqual([]);
});

test("find what isn't fair: it is fixed, the test runs, and we hear what it shows", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, CAR);
  await expect(page.locator("#prompt")).toHaveText("We want to know which ramp makes a car go farther.");
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["want-ramps", "what-else", "c-push", "c-car", "c-floor"]);
  await expect(page.locator("#stage .tape")).toHaveCount(0);
  await clear(page);
  await card(page, "car").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#stage .scene.run .tape")).toHaveCount(2);
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["fair-now", "fact-steep"]);
});

test("a miss says it is the same on both sides; the second one locks, fixes it and runs the test", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, WATER);
  await card(page, "size").dblclick(); // a burst counts once
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await expect(page.locator("#msg")).toHaveText("Try again! That is the same on both sides.");
  await expect.poll(() => said(page)).toEqual(["try-again", "same-both"]);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "time").click();
  await expect(card(page, "water")).toHaveClass(/answer/);
  await expect(page.locator("#stage .puddle.gone")).toHaveCount(1);
  await expect.poll(() => said(page)).toEqual(["here-it-is", "c-water", "fair-now", "m-sponge", "fact-soak"]);
});

test("Help me and the digits work", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, APP, { seed: 5 });
  await ask(page, CAR);
  await page.locator("#hintBtn").click();
  await expect(card(page, "car")).toHaveClass(/hint/);
  await page.keyboard.press("2");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

const put = (f, st) => async (page) => { const q = await page.evaluate((f) => { const x = FAIR.find((y) => y.k === f); return { type: "fair", f, opts: [x.same[0], x.odd, x.same[1]], a: 1 }; }, f); await ask(page, q); await page.evaluate((st) => { Object.assign(states[0], st); renderQuestion(); }, st); };
fits(APP, ["car", "push", "rug", "water", "size", "toys"].flatMap((f) => [{ name: f, set: put(f, {}) }, { name: `${f}-done`, set: put(f, { solved: true }) }]),
  { parts: ["header", "#loop", "#prompt", "#stage > *", "#msg", "#choices", ".buttons .btn", ".arrow"], targets: "#choices button" });
