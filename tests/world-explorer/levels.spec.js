// World Explorer: Easy | Medium | Hard. Hard follows a way on a map with a compass, and solves continent riddles.
// Golden rules R1-R6, C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp } = require("../helpers");
const { TAP_GAP, said, clear, remembered, voices, fits } = require("../levels-kit");
const APP = "world-explorer";

async function ask(page, ...qs) {
  await page.evaluate((qs) => { stopAudio(); level = "hard"; deck = qs; states = deck.map(freshState); index = 0; lit = null; renderQuestion(); window.__clips.length = 0; }, qs);
}
const place = (page, c) => page.locator(`#trail .place[data-cell="${c}"]`);
// house tent tree pond / mountain beach boat train / wheel flowers school castle: from the beach north, east, south
const WAY = { type: "route", cells: ["house", "tent", "tree", "pond", "mountain", "beach", "boat", "train", "wheel", "flowers", "school", "castle"], path: [5, 1, 2, 6] };
const RIDDLE = { type: "riddle", k: "africa" };

remembered(APP, { first: "easy", only: ["route", "riddle"], mix: "mix", note: "Follow the way on a map" });
voices(APP, ["route-q", "route-done", "what-am-i", "dir-n", "dir-e", "dir-s", "dir-w", "pl-tree", "pl-castle", "r-africa", "r-antarctica"]);

test("every way stays on the map, one square at a time, and never crosses itself", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [];
    if (PLACES.length < COLS * ROWS || CONTINENTS.some((c) => !RIDDLES[c.k] || RIDDLES[c.k].includes(c.name))) out.push("tables");
    for (let n = 0; n < 300; n++) {
      const q = routeItem();
      if (new Set(q.cells).size !== 12 || q.path.length !== 4 || new Set(q.path).size !== 4) out.push(`${q.path}`);
      for (let i = 0; i < 3; i++) if (!dirOf(q, i)) out.push(`no way ${q.path}`);
    }
    if (stepTo(0, "n") !== null || stepTo(0, "w") !== null || stepTo(3, "e") !== null || stepTo(11, "s") !== null || stepTo(5, "n") !== 1) out.push("edges");
    level = "hard"; mode = "mix"; roundSize = 4;
    if (makeDeck().map((q) => q.type).join() !== "route,riddle,route,riddle") out.push("mix");
    return [...new Set(out)];
  });
  expect(problems).toEqual([]);
});

test("follow the way: north, east, south", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, WAY);
  await expect(page.locator("#scene")).toBeHidden();
  await expect(page.locator("#prompt")).toHaveText("Go north, up the map!");
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["route-q", "dir-n"]);
  await clear(page);
  await place(page, 1).click();
  await expect(place(page, 1)).toHaveClass(/here/);
  await expect(page.locator("#way .leg.done")).toHaveCount(1);
  await expect.poll(() => said(page)).toEqual(["pl-tent", "dir-e"]);
  await page.waitForTimeout(TAP_GAP);
  await place(page, 2).click();
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await place(page, 6).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toContainText("You followed the map all the way!");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["pl-boat", "route-done"]);
});

test("a miss says the place and the way again; the second one locks and shows the whole way", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, WAY, RIDDLE);
  await place(page, 9).dblclick(); // a burst counts once
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await expect(page.locator("#msg")).toHaveText("The sunflowers! Try again!");
  await expect.poll(() => said(page)).toEqual(["pl-flowers", "try-again", "dir-n"]);
  await page.waitForTimeout(TAP_GAP);
  await place(page, 5).click(); // where the child stands: not a miss
  expect(await page.evaluate(() => states[0].tries)).toBe(1);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await place(page, 4).click();
  await expect(page.locator("#trail .place.been")).toHaveCount(4);
  await expect(page.locator("#trail .walk.shown")).toHaveCount(1);
  await expect.poll(() => said(page)).toEqual(["here-it-is", "pl-tent", "pl-tree", "pl-boat"]);
  await page.locator("#next").click(); // the world comes back
  await expect(page.locator("#scene")).toBeVisible();
  await expect(page.locator("#trail")).toBeHidden();
});

test("a riddle: tap the continent it is", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, RIDDLE);
  await expect(page.locator("#prompt")).toHaveText("What am I?");
  await expect(page.locator("#msg")).toContainText("deserts and grasslands");
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["r-africa", "what-am-i"]);
  await clear(page);
  await page.locator('.hit[data-k="asia"]').click();
  await expect(page.locator("#msg")).toHaveText("That's Asia. Try again!");
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await page.locator('.hit[data-k="africa"]').click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("I am Africa!");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["c-africa"]);
});

test("Help me and the keyboard follow the way", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, APP, { seed: 5 });
  await ask(page, WAY);
  await page.locator("#hintBtn").click();
  await expect(place(page, 1)).toHaveClass(/hint/);
  for (const c of [1, 2, 6]) { await place(page, c).focus(); await page.keyboard.press("Enter"); await expect(place(page, c)).toBeFocused(); await page.waitForTimeout(TAP_GAP); }
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#finish")).toBeVisible();
  await expect(page.locator("#trail")).toBeHidden();
});

const put = (q, st = {}, msg) => async (page) => { await ask(page, q); await page.evaluate(([st, msg]) => { Object.assign(states[0], st); renderQuestion(); if (msg) document.getElementById("msg").textContent = msg; }, [st, msg]); };
fits(APP, [
  { name: "way", set: put(WAY) },
  { name: "way-miss", set: put(WAY, { at: 1, tries: 1, missed: [9] }, "The Ferris wheel! Try again!") },
  { name: "way-done", set: put(WAY, { at: 3, solved: true }) },
  { name: "way-lost", set: put(WAY, { lost: true }) },
  { name: "riddle", set: put({ ...RIDDLE, k: "antarctica" }) },
  { name: "riddle-lost", set: put({ ...RIDDLE, k: "north-america" }, { lost: true }) },
], { parts: ["header", "#prompt", "#stage > *", "#way", "#msg", ".buttons", ".arrow"], targets: "#trail .place" });
