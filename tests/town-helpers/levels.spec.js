// Town Helpers: Easy | Medium | Hard. Hard needs two helpers together, and finds the road to the right house.
// Golden rules R1-R6, C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp } = require("../helpers");
const { TAP_GAP, said, clear, remembered, voices, fits } = require("../levels-kit");
const APP = "town-helpers";

async function ask(page, ...qs) {
  await page.evaluate((qs) => { stopAudio(); deck = qs; states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0; }, qs);
}
const card = (page, k) => page.locator(`#choices [data-k="${k}"]`);
const SNOW = { type: "two", team: "snow", choices: ["baker", "paramedic", "snowplow", "librarian"] };
const WAY = { type: "way", house: 7, houses: [3, 7, 9], mid: [1, 0, 2], end: [2, 0, 1], choices: ["circle", "square", "triangle"] }; // the triangle road

remembered(APP, { first: "medium", only: ["two", "way"], note: "Two helpers" });
voices(APP, ["two-help", "who-else", "t-snow", "t-teeth", "house-1", "house-9", "which-road", "road-tip", "mail"]);

test("every level makes sound questions", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [];
    for (const l of ["easy", "medium", "hard"]) {
      level = l; mode = "all"; roundSize = 10;
      const kinds = new Set();
      for (let n = 0; n < 60; n++) for (const q of makeRound()) {
        kinds.add(q.type);
        if (new Set(q.choices).size !== q.choices.length) out.push(`${q.type}: a choice twice`);
        if (q.type === "two") {
          const t = teamOf(q);
          if (q.choices.length !== 4 || answersOf(q).some((i) => i < 0) || q.choices.some((k) => t.not.includes(k))) out.push(`${q.team}: ${q.choices}`);
        }
        if (q.type === "way") {
          const r = answerOf(q);
          if (new Set(q.houses).size !== 3 || q.houses[q.end[r]] !== q.house) out.push(`house ${q.house}: road ${r}`);
          if (q.mid[r] === r || q.end[r] === q.mid[r]) out.push("the road goes straight across");
        }
      }
      if ([...kinds].sort().join() !== [...LEVELS[l].all].sort().join()) out.push(`${l}: ${[...kinds]}`);
    }
    for (const t of TEAMS) {
      for (const k of [...t.who, ...t.not]) if (!helperOf(k).need) out.push(`${t.k}: ${k}`);
      for (const k of t.who) if (t.say.toLowerCase().includes(helperOf(k).name)) out.push(`${t.k} says ${k}`);
      const q = { type: "two", team: t.k };
      if (teamScene(q, freshState()) === teamScene(q, { ...freshState(), solved: true })) out.push(`${t.k}: no picture`);
    }
    return [...new Set(out)].slice(0, 10);
  });
  expect(problems).toEqual([]);
});

test("two helpers, in any order; the first one says how they help", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, SNOW);
  await expect(page.locator("#msg")).toHaveText("Two helpers can work together! Which two?");
  await card(page, "paramedic").click();
  await expect(card(page, "paramedic")).toHaveClass(/done/);
  await expect(page.locator("#msg")).toHaveText("Yes! Who else can help?");
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect.poll(() => said(page)).toEqual(["y-paramedic", "who-else"]);
  await page.waitForTimeout(TAP_GAP);
  await card(page, "paramedic").click(); // found already: nothing happens
  await card(page, "snowplow").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toContainText("The snowplow operator and the paramedic can help!");
  await expect.poll(async () => (await said(page)).slice(-2)).toEqual(["y-snowplow", "y-paramedic"]);
});

test("find the way: a miss gives a tip; the second one locks and lights up the road", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, WAY, WAY, WAY);
  await expect(page.locator("#prompt")).toHaveText("This letter is for house 7!");
  await card(page, "circle").dblclick(); // a burst counts once
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await expect(page.locator("#msg")).toHaveText("Try again! Start at the house. Follow the road back with your finger.");
  await expect.poll(() => said(page)).toEqual(["try-again", "road-tip"]);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "square").click();
  await expect(card(page, "triangle")).toHaveClass(/answer/);
  await expect(page.locator("#stage .road.right")).toHaveCount(1);
  await expect.poll(() => said(page)).toEqual(["here-it-is", "mail"]);
  await page.locator("#next").click();
  await page.locator('#stage [data-road="2"]').click(); // the mark on the map works too
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.locator("#next").click();
  await page.locator("#hintBtn").click();
  await expect(card(page, "triangle")).toHaveClass(/hint/);
});

test("two misses lock it and show both helpers; digits answer too", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, APP, { seed: 5 });
  await ask(page, SNOW, SNOW, WAY);
  await card(page, "baker").click();
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "librarian").click();
  await expect(page.locator("#choices .answer")).toHaveCount(2);
  await expect.poll(() => said(page)).toEqual(["here-who", "y-snowplow", "y-paramedic"]);
  await page.keyboard.press("ArrowRight");
  await page.locator("#hintBtn").click();
  await expect(page.locator("#choices .hint")).toHaveCount(1);
  await page.keyboard.press("3");
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("2");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("3");
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

const put = (q, st = {}, msg) => async (page) => { await ask(page, q); await page.evaluate(([st, msg]) => { Object.assign(states[0], st); renderQuestion(); if (msg) document.getElementById("msg").textContent = clipText("try-again") + " " + clipText(msg); }, [st, msg]); };
fits(APP, [
  ...["snow", "pipe", "kitten", "trip", "bread", "teeth"].flatMap((team) => [
    { name: `two-${team}`, set: async (page) => { const q = await page.evaluate((k) => makeTeam(k), team); await put(q)(page); } },
    { name: `two-${team}-done`, set: async (page) => { const q = await page.evaluate((k) => makeTeam(k), team); await put(q, { lost: true })(page); } }]),
  { name: "way", set: put(WAY, { tries: 1, wrong: [0] }, "road-tip") },
  { name: "way2", set: put({ ...WAY, houses: [5, 1, 7], mid: [2, 0, 1], end: [1, 2, 0] }) },
  { name: "way-done", set: put(WAY, { lost: true }) },
]);
