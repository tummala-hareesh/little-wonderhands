// Feeling Friends: Easy | Medium | Hard. Hard has two feelings in one story: two friends who feel differently, or one
// friend who feels two things. Never "Correct!" here. Golden rules R1-R6, C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp } = require("../helpers");
const { TAP_GAP, said, clear, remembered, voices, fits } = require("../levels-kit");
const APP = "feeling-friends";

async function ask(page, ...qs) {
  await page.evaluate((qs) => {
    stopAudio();
    deck = qs.map(([k, ...items]) => ({ type: "two", k, items, ok: PAIRS.find((p) => p.k === k).f.map((f) => items.indexOf(f)) }));
    states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0;
  }, qs);
}
const face = (page, k) => page.locator(`#stage .choice[data-clip="f-${k}"]`);
const look = (page, who) => page.locator(`#scene [data-friend="${who}"]`).first();
const RAIN = ["rain", "scared", "sad", "happy", "shy"], SCHOOL = ["school", "sad", "happy", "scared", "calm"];

remembered(APP, { first: "easy", only: ["two"], note: "Two friends" });
voices(APP, ["two-things", "one-more", "two-ok", "x-rain", "x-sing", "how-beaver", "how-raccoon"]);

test("two friends: each is asked in turn, and both feelings are okay", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await page.evaluate(() => { level = "hard"; });
  await ask(page, RAIN);
  await expect(page.locator("#msg")).toHaveText("How might Beaver feel?");
  await expect(look(page, "beaver")).toHaveAttribute("data-look", "plain");
  await face(page, "happy").click();
  await expect(look(page, "beaver")).toHaveAttribute("data-look", "happy");
  await expect(look(page, "raccoon")).toHaveAttribute("data-look", "plain");
  await expect(page.locator("#msg")).toHaveText("How might Raccoon feel?");
  await expect.poll(() => said(page)).toEqual(["f-happy", "how-raccoon"]);
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await face(page, "sad").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("Beaver: maybe happy. Raccoon: maybe sad. That's okay.");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["a-happy", "a-sad", "both-ok"]);
});

test("one friend, two feelings: any order; a miss shows a feeling on the face as the clue", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await page.evaluate(() => { level = "hard"; });
  await ask(page, SCHOOL);
  await expect(page.locator("#msg")).toHaveText("You can feel two things at once! Which two?");
  await face(page, "calm").dblclick(); // a burst counts once
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await expect(look(page, "bunny")).toHaveAttribute("data-look", "happy");
  await expect.poll(() => said(page)).toEqual(["try-again", "x-school", "two-things"]);
  await page.waitForTimeout(TAP_GAP);
  await face(page, "scared").click();
  await expect(page.locator("#msg")).toHaveText("Yes, maybe! What else?");
  await page.waitForTimeout(TAP_GAP);
  await face(page, "scared").click(); // found already: nothing happens
  await face(page, "happy").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("Bunny: maybe happy, and scared too. That's okay.");
});

test("two misses lock it, show both feelings and say them", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await page.evaluate(() => { level = "hard"; });
  await ask(page, RAIN, SCHOOL);
  await face(page, "scared").click();
  await page.waitForTimeout(TAP_GAP);
  await face(page, "happy").click();
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await face(page, "shy").click(); // one retry for the whole question
  await expect(face(page, "sad")).toHaveClass(/answer/);
  await expect(look(page, "raccoon")).toHaveAttribute("data-look", "sad");
  await expect.poll(() => said(page)).toEqual(["here-it-is", "a-happy", "a-sad", "both-ok"]);
  await page.locator("#next").click();
  await page.locator("#back").click();
  await face(page, "sad").click();
  expect(await page.evaluate(() => [states[0].lost, states[0].solved])).toEqual([true, false]);
});

test("Help me and the keyboard find both feelings", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, APP, { seed: 5 });
  await page.evaluate(() => { level = "hard"; });
  await ask(page, RAIN, SCHOOL);
  await page.locator("#hintBtn").click();
  await expect(face(page, "happy")).toHaveClass(/hint/);
  await page.keyboard.press("3");
  await page.waitForTimeout(TAP_GAP);
  await page.locator("#hintBtn").click();
  await expect(face(page, "sad")).toHaveClass(/hint/);
  await page.keyboard.press("2");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  await face(page, "happy").focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(TAP_GAP);
  await face(page, "scared").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

const put = (k, st) => async (page) => { await page.evaluate(([k, st]) => { stopAudio(); level = "hard"; deck = [makeTwo(PAIRS.find((p) => p.k === k))]; states = [freshState()]; index = 0; if (st) { states[0].got = deck[0].ok.slice(); states[0].solved = true; states[0].chosen = deck[0].ok[1]; } renderQuestion(); }, [k, st]); };
fits(APP, ["rain", "race", "dark", "turn", "school", "card", "bye", "sing"].flatMap((k) => [{ name: k, set: put(k, false) }, { name: `${k}-done`, set: put(k, true) }]),
  { parts: ["header", "#prompt", "#scene", "#msg", "#choices", ".buttons .btn", ".arrow", ".place"], targets: "#choices button" });
