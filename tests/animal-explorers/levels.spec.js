// Animal Explorers: Easy | Medium | Hard. Hard gets an animal ready for winter, and finds who does the same.
// Golden rules R1-R6, C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp } = require("../helpers");
const { TAP_GAP, said, clear, remembered, voices, fits } = require("../levels-kit");
const APP = "animal-explorers";

async function ask(page, ...qs) {
  await page.evaluate((qs) => { stopAudio(); level = "hard"; deck = qs.map((q) => ({ ...q, animal: animalOf(q.animal) })); states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0; }, qs);
}
const card = (page, k) => page.locator(`#choices .choice[data-value="${k}"]`);
const BEAR = { type: "plan", animal: "bear", opts: ["mittens", "den", "flock", "food"] };
const FOX = { type: "same", animal: "fox", opts: ["duck", "owl", "bat"] };

remembered(APP, { first: "easy", only: ["plan", "same"], mix: "both", note: "Plan for winter" });
voices(APP, ["plan-q", "one-more", "for-people", "for-other", "who-same", "why-sleep", "why-trip", "why-stay", "t-food", "t-umbrella"]);

test("every level makes sound questions", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [];
    for (const p of PLANS) {
      if (!animalOf(p.k).way || p.need.length !== 2 || p.need.includes(p.no)) out.push(p.k);
      for (const k of [...p.need, p.no]) if (!thingOf(k) || thingOf(k).people) out.push(`${p.k}: ${k}`);
    }
    for (const lv of ["easy", "medium", "hard"]) {
      level = lv; mode = "both";
      for (let n = 0; n < 60; n++) {
        const d = makeDeck(6);
        if ([...new Set(d.map((q) => q.type))].sort().join() !== [...LEVELS[lv].all].sort().join()) out.push(`${lv}: ${d.map((q) => q.type)}`);
        for (const q of d) {
          if (q.type === "plan" && (new Set(q.opts).size !== 4 || !planOf(q).need.every((k) => q.opts.includes(k)))) out.push(`plan ${q.opts}`);
          if (q.type === "same" && (q.opts.includes(q.animal.k) || new Set(q.opts).size !== 3 || q.opts.filter((k) => animalOf(k).way === q.animal.way).length !== 1)) out.push(`same ${q.animal.k}: ${q.opts}`);
        }
      }
    }
    return [...new Set(out)].slice(0, 10);
  });
  expect(problems).toEqual([]);
});

test("a winter plan: two things in any order, and why it helps", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, BEAR);
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["a-bear", "plan-q", "t-mittens", "t-den", "t-flock", "t-food"]);
  await clear(page);
  await card(page, "food").click();
  await expect(card(page, "food")).toHaveClass(/done/);
  await expect(page.locator("#msg")).toHaveText("Yes! What else?");
  await expect.poll(() => said(page)).toEqual(["t-food", "one-more"]);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "den").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toContainText("Sleeping helps, because there is not much food in winter.");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["t-food", "t-den", "why-sleep"]);
});

test("a miss says who the thing is for; the second one locks and shows both", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, BEAR);
  await card(page, "mittens").dblclick(); // a burst counts once
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await expect(page.locator("#msg")).toHaveText("Try again! That one is for people!");
  await expect.poll(() => said(page)).toEqual(["try-again", "for-people"]);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "flock").click();
  await expect(page.locator("#choices .answer")).toHaveCount(2);
  await expect.poll(() => said(page)).toEqual(["here-it-is", "t-food", "t-den", "why-sleep"]);
});

test("who does the same: a miss tells what that animal really does", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, FOX);
  await expect(page.locator("#prompt")).toHaveText("Fox: Stay and keep warm!");
  await card(page, "duck").click();
  await expect(page.locator("#msg")).toHaveText("Try again! Many ducks fly south to where it's warm.");
  await expect.poll(() => said(page)).toEqual(["try-again", "fact-duck"]);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "owl").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["a-owl", "way-stay", "fact-owl"]);
});

test("Help me and the digits work", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, APP, { seed: 5 });
  await ask(page, BEAR, FOX);
  await page.locator("#hintBtn").click();
  await expect(card(page, "food")).toHaveClass(/hint/);
  await page.keyboard.press("4");
  await page.waitForTimeout(TAP_GAP);
  await page.locator("#hintBtn").click();
  await expect(card(page, "den")).toHaveClass(/hint/);
  await page.keyboard.press("2");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("2");
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

const put = (q, st = {}, msg) => async (page) => { await ask(page, q); await page.evaluate(([st, msg]) => { Object.assign(states[0], st); renderQuestion(); if (msg) document.getElementById("msg").textContent = `Try again! ${clipText(msg)}`; }, [st, msg]); };
const plan = (animal, opts) => ({ type: "plan", animal, opts });
fits(APP, [
  { name: "plan-bear", set: put(BEAR) },
  { name: "plan-bear-miss", set: put(BEAR, { got: ["food"], tries: 1, missed: ["flock"] }, "for-other") },
  { name: "plan-butterfly-lost", set: put(plan("butterfly", ["nectar", "den", "umbrella", "firs"]), { lost: true }) },
  { name: "plan-bat", set: put(plan("bat", ["cave", "mice", "boots", "food"])) },
  { name: "plan-ladybug", set: put(plan("ladybug", ["leaves", "friends", "skis", "mice"])) },
  { name: "plan-duck", set: put(plan("duck", ["south", "flock", "skis", "den"])) },
  { name: "plan-wolf-done", set: put(plan("wolf", ["fur", "pack", "skis", "south"]), { solved: true }) },
  { name: "same", set: put(FOX, { tries: 1, missed: ["duck"] }, "fact-butterfly") },
  { name: "same-lost", set: put({ type: "same", animal: "whale", opts: ["butterfly", "owl", "groundhog"] }, { lost: true }) },
]);
