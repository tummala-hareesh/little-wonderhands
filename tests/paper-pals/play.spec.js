// Paper Pals, played through in a real browser.
const { test, expect } = require("@playwright/test");
const { openApp, fitProblems, playedClips } = require("../helpers");

const open = (page, k) => page.evaluate((k) => openModel(k), k);
const now = (page) => page.evaluate(() => ({ index, type: deck[index] && deck[index].type, st: states[index] }));
const PARTS = ["header", "#prompt", "#progress", "#stage .paper", "#msg", "#choices button", ".buttons", "#back", "#next"];
const errorsOf = (page) => { const e = []; page.on("pageerror", (x) => e.push(x.message)); return e; };

/** Do what the step asks, once. */
async function doStep(page) {
  const { type } = await now(page);
  if (type === "fold") {
    for (let i = 0; i < 5 && !(await now(page)).st.solved; i++) await page.locator("#corner").click();
  } else if (type === "done") await page.locator(".go").click();
  else await page.locator("#choices .pick").nth(await page.evaluate(() => deck[index].a)).click();
  expect((await now(page)).st.solved).toBe(true);
}

test("the shelf offers this level's models, says each name, and a tap opens one", async ({ page }) => {
  await openApp(page, "paper-pals", { seed: 5 });
  await expect(page.locator("#prompt")).toHaveText("What shall we fold?");
  await expect(page.locator("#choices .pick .lab")).toHaveText(["dog", "cat", "tulip", "ice cream cone"]);
  await expect.poll(() => playedClips(page)).toContain("/apps/paper-pals/audio/m-cone.wav");
  await page.getByRole("button", { name: "cat" }).click();
  await expect(page.locator("#prompt")).toHaveText(/Fold the bottom corner up|What will it look like/);
  await page.locator("#back").click();
  await expect(page.locator("#prompt")).toHaveText("What shall we fold?");
});

for (const k of ["dog", "cat", "tulip", "cone", "bunny", "cup", "whale", "plane", "heart", "helmet", "chooser"]) {
  test(`${k}: every step can be done, and the shield comes at the end`, async ({ page }) => {
    const errors = errorsOf(page);
    await openApp(page, "paper-pals", { seed: 7 });
    await open(page, k);
    const n = await page.evaluate(() => deck.length);
    for (let i = 0; i < n; i++) { await doStep(page); await page.locator("#next").click(); }
    await expect(page.locator(".win .shield")).toBeVisible();
    await expect(page.locator("#msg")).toContainText(`You got ${n} of ${n}!`);
    await page.locator("#next").click();
    await expect(page.locator("#prompt")).toHaveText("What shall we fold?");
    expect(errors).toEqual([]);
  });
}

test("after a fold the child folds real paper; Show me again replays it and changes nothing", async ({ page }) => {
  await openApp(page, "paper-pals", { seed: 5 });
  await page.evaluate(() => { mode = "fold"; openModel("dog"); });
  await expect(page.locator("#msg")).toHaveText("Turn your paper like a diamond, with the white side up.");
  await doStep(page);
  await expect(page.locator("#msg")).toHaveText("Now you fold your paper! Press the fold flat.");
  await page.getByRole("button", { name: "Show me again" }).click();
  expect((await now(page)).st).toMatchObject({ solved: true, done: 1 });
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("▶ never folds for the child: a skipped step comes back in Practise again", async ({ page }) => {
  await openApp(page, "paper-pals", { seed: 5 });
  await page.evaluate(() => { mode = "fold"; openModel("tulip"); });
  await page.locator("#next").click();
  for (let i = 0; i < 3; i++) { await doStep(page); await page.locator("#next").click(); }
  await expect(page.locator(".shield")).toHaveCount(0);
  await page.locator("#practise").click();
  expect(await page.evaluate(() => deck.map((q) => [q.type, q.s]))).toEqual([["fold", 0]]);
});

test("a guess: one retry, then the paper is shown and the question locks", async ({ page }) => {
  await openApp(page, "paper-pals", { seed: 5 });
  await page.evaluate(() => { level = "hard"; openModel("heart"); index = deck.findIndex(isGuess); renderQuestion(); });
  const [w1, w2] = await page.evaluate(() => [0, 1, 2].filter((i) => i !== deck[index].a));
  await page.locator("#choices .pick").nth(w1).click();
  await expect(page.locator("#msg")).toContainText("Try again!");
  await page.waitForTimeout(400);
  await page.locator("#choices .pick").nth(w2).click();
  await expect(page.locator("#msg")).toContainText("Here it is!");
  await expect(page.locator("#choices .answer")).toHaveCount(1);
  await expect(page.locator("body")).not.toContainText(/wrong/i);
});

test("with animations on: the corner can be tapped or dragged, and mashing or leaving mid-fold breaks nothing", async ({ page }) => {
  const errors = errorsOf(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openApp(page, "paper-pals", { seed: 5 });
  await page.evaluate(() => { mode = "fold"; openModel("dog"); });
  // Drag the top corner down: it folds, and never turns the page.
  const b = await page.locator("#corner").boundingBox();
  await page.mouse.move(b.x + 30, b.y + 30); await page.mouse.down(); await page.mouse.move(b.x + 40, b.y + 130, { steps: 5 }); await page.mouse.up();
  await expect.poll(async () => (await now(page)).st.solved).toBe(true);
  expect((await now(page)).index).toBe(0);
  // Leave in the middle of a fold, and come back: the step is where it was.
  await page.locator("#next").click();
  await page.evaluate(() => { for (let i = 0; i < 6; i++) foldNow(); });
  await page.locator("#next").click();
  await page.waitForTimeout(1200);
  await page.locator("#back").click();
  expect(await now(page)).toMatchObject({ index: 1, st: { solved: false, done: 0 } });
  await expect(page.locator("#corner")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a fold moves by itself: transform only, cleared by a timer", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openApp(page, "paper-pals", { seed: 5 });
  await page.evaluate(() => { mode = "fold"; openModel("chooser"); foldNow(); });
  expect(await page.locator(".moving").evaluate((e) => e.style.transitionProperty)).toBe("transform");
  await expect.poll(async () => (await now(page)).st.done, { timeout: 4000 }).toBe(1);
  await expect(page.locator(".moving")).toHaveCount(0);
  expect(await page.evaluate(() => [playFold, burst].map(String).join(""))).not.toMatch(/requestAnimationFrame|transitionend|animationend/);
});

test("every step fits every screen, with a corner big enough to tap", async ({ page, isMobile }) => {
  test.skip(!isMobile, "small screens; run once");
  test.setTimeout(90000);
  await openApp(page, "paper-pals", { seed: 5 });
  const bad = [];
  for (const [width, height] of [[320, 568], [390, 844], [568, 320], [844, 390], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    for (const lv of ["easy", "medium", "hard"]) {
      await page.evaluate((v) => { level = v; newGame(); }, lv);
      bad.push(...(await fitProblems(page, PARTS)).map((p) => `${width}x${height} shelf ${lv}: ${p}`));
      for (const k of await page.evaluate(() => shelfModels().map((m) => m.k))) {
        await open(page, k);
        const n = await page.evaluate(() => deck.length);
        for (let i = 0; i < n; i++) {
          await page.evaluate((i) => { index = i; renderQuestion(); }, i);
          bad.push(...(await fitProblems(page, PARTS)).map((p) => `${width}x${height} ${k} ${i + 1}: ${p}`));
          const c = await page.evaluate(() => { const e = document.getElementById("corner"); return e && e.getBoundingClientRect().toJSON(); });
          if (c && (c.width < 44 || c.x < -12 || c.y < -12 || c.x + c.width > width + 12)) bad.push(`${width}x${height} ${k} ${i + 1}: corner ${JSON.stringify(c)}`);
        }
      }
    }
  }
  expect(bad).toEqual([]);
});
