// Cloud Makers: Easy | Medium | Hard. Hard fills the water cycle's circle from any step, and thinks back one step.
// Golden rules R1-R6, C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp } = require("../helpers");
const { TAP_GAP, said, clear, remembered, voices, fits } = require("../levels-kit");
const APP = "cloud-makers";

async function ask(page, ...qs) {
  await page.evaluate((qs) => { stopAudio(); level = "hard"; deck = qs.map((q) => ({ cold: false, ...q })); states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0; }, qs);
}
const card = (page, k) => page.locator(`#choices .choice[data-value="${k}"]`);
const RING = { type: "order", step: "prec", choices: ["cond", "evap", "coll"] };
const BEFORE = { type: "before", step: "evap", choices: ["prec", "coll", "cond"] };

remembered(APP, { first: "easy", only: ["order", "before"], mix: "both", note: "Put the circle in order" });
voices(APP, ["circle-q", "what-next", "what-before", "comes-before"]);

test("hard makes sound questions: every step can start the circle or be asked about", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [], seen = new Set();
    level = "hard"; mode = "both"; roundSize = 8;
    for (let n = 0; n < 50; n++) for (const q of makeDeck()) {
      seen.add(q.type + q.step);
      if (new Set(q.choices).size !== 3) out.push(`${q.type}: ${q.choices}`);
      for (let at = 0; at < (q.type === "order" ? 3 : 1); at++) if (!q.choices.includes(answerOf(q, { at }))) out.push(`${q.type} ${q.step}: no answer`);
    }
    if (seen.size !== 12) out.push(`only ${[...seen]}`);
    if (["evap", "cond", "prec", "coll"].map((k) => along(k, -1)).join() !== "coll,evap,cond,prec") out.push("before");
    return [...new Set(out)];
  });
  expect(problems).toEqual([]);
});

test("fill the circle from the rain: each step is told, then round it goes", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, RING);
  await expect(page.locator("#scene")).toBeHidden();
  await expect(page.locator("#ring .spot.in")).toHaveCount(1);
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["circle-q", "word-prec", "what-next"]);
  await clear(page);
  await card(page, "coll").click();
  await expect(page.locator("#ring .spot.in")).toHaveCount(2);
  await expect(page.locator("#choices .choice")).toHaveCount(2);
  await expect.poll(() => said(page)).toEqual(["step-coll", "what-next"]);
  await page.waitForTimeout(TAP_GAP);
  await card(page, "evap").click();
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "cond").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["cycle"]);
});

test("a miss in the circle tells the last step again; the second one locks and fills it", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, RING, BEFORE);
  await card(page, "cond").dblclick(); // a burst counts once
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await expect(page.locator("#msg")).toHaveText("Try again! What comes after precipitation?");
  await expect.poll(() => said(page)).toEqual(["word-cond", "try-again", "step-prec", "what-next"]);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "evap").click();
  await expect(page.locator("#ring .spot.shown")).toHaveCount(3);
  await expect.poll(() => said(page)).toEqual(["here-it-is", "word-prec", "word-coll", "word-evap", "word-cond", "cycle"]);
  await page.locator("#next").click(); // the picture comes back
  await expect(page.locator("#scene")).toBeVisible();
  await expect(page.locator("#ring")).toHaveCount(0);
});

test("what came just before", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, BEFORE);
  await expect(page.locator("#prompt")).toHaveText("What came just before this?");
  await expect(page.locator("#scene")).toHaveClass(/evap/);
  await card(page, "coll").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toContainText("Collection comes just before evaporation!");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["word-coll", "comes-before", "word-evap"]);
});

test("Help me, the digits, and the finish screen after a circle", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, APP, { seed: 5 });
  await ask(page, RING);
  await page.locator("#hintBtn").click();
  await expect(card(page, "coll")).toHaveClass(/hint/);
  for (const d of ["3", "2", "1"]) { await page.keyboard.press(d); await page.waitForTimeout(TAP_GAP); }
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#next")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#finish")).toBeVisible();
  await expect(page.locator("#ring")).toHaveCount(0);
});

const put = (q, st = {}, msg) => async (page) => { await ask(page, q); await page.evaluate(([st, msg]) => { Object.assign(states[0], st); renderQuestion(); if (msg) document.getElementById("msg").textContent = msg; }, [st, msg]); };
fits(APP, [
  { name: "ring", set: put(RING) },
  { name: "ring-miss", set: put(RING, { at: 1, tries: 1, missed: ["cond"] }, "Try again! What comes after precipitation?") },
  { name: "ring-done", set: put(RING, { solved: true, at: 3 }) },
  { name: "ring-lost", set: put(RING, { lost: true }) },
  { name: "before", set: put(BEFORE) },
  { name: "before-lost", set: put({ ...BEFORE, step: "prec", choices: ["coll", "evap", "cond"] }, { lost: true }) },
], { parts: ["header", "#prompt", "#stage > *:not(.hidden)", "#word", "#msg", "#choices", ".buttons .btn", ".arrow"], targets: "#choices button" });
