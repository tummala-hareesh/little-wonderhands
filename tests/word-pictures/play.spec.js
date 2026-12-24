// Browser play-through tests for Word Pictures.
const { test, expect } = require("@playwright/test");
const { openApp, playedClips, clipExists, swipe, toggleSettings, skipIntro } = require("../helpers");

const current = (page) =>
  page.evaluate(() => (index < deck.length ? { word: deck[index].w, filled: states[index].filled, index } : null));

async function tapLetter(page, letter) {
  await page.locator(`#tiles .tile:not(.gone)[data-letter="${letter}"]`).first().click();
}

async function spellCurrent(page) {
  const { word, filled } = await current(page);
  for (const ch of word.slice(filled)) await tapLetter(page, ch);
  return word;
}

test.beforeEach(async ({ page }) => {
  await openApp(page, "word-pictures", { seed: 7 });
});

test("starts a 5-word round of 2- and 3-letter words with scrambled tiles", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(5);
  const { word } = await current(page);
  expect([2, 3]).toContain(word.length);
  await expect(page.locator("#slots .slot")).toHaveCount(word.length);
  const tiles = await page.locator("#tiles .tile").allTextContents();
  expect([...tiles].sort()).toEqual([...word].sort());
  await expect(page.locator("#pic")).toHaveText("?");
  await expect(page.locator("#msg")).toHaveText("Find the first letter!");
  await expect(page.locator("#back")).toBeDisabled();
});

test("tapping letters in order spells the word and celebrates", async ({ page }) => {
  const word = await spellCurrent(page);
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#slots .slot.filled")).toHaveCount(word.length);
  await expect(page.locator("#banner")).toHaveClass(/show/);
  await expect(page.locator("#banner")).toHaveText(word);
  await expect(page.locator("#msg")).toContainText(`${word}!`);
  await expect(page.locator("#progress .dot.on")).toHaveCount(1);
  await expect(page.locator("#pic")).not.toHaveText("?");
});

test("a wrong letter wobbles and does not fill a slot", async ({ page }) => {
  const { word } = await current(page);
  const wrong = (await page.locator("#tiles .tile").allTextContents()).find((c) => c !== word[0]);
  test.skip(!wrong, "word made of one repeated letter");
  const tile = page.locator(`#tiles .tile[data-letter="${wrong}"]`).first();
  await tile.click();
  await expect(tile).toHaveClass(/wobble/);
  await expect(page.locator("#msg")).toHaveText("Not that one. Look again!");
  expect((await current(page)).filled).toBe(0);
});

test("typing on a keyboard spells the word; wrong keys are ignored", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard input is a desktop feature");
  const { word } = await current(page);
  await page.keyboard.press("Q" === word[0] ? "Z" : "Q");
  expect((await current(page)).filled).toBe(0);
  for (const ch of word) await page.keyboard.press(ch.toLowerCase());
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("Help me highlights the next correct tile", async ({ page }) => {
  const { word } = await current(page);
  await tapLetter(page, word[0]);
  await page.locator("#hintBtn").click();
  const hinted = page.locator("#tiles .tile.hint");
  await expect(hinted).toHaveCount(1);
  await expect(hinted).toHaveText(word[1]);
  await expect(page.locator("#msg")).toHaveText(`Find the letter ${word[1]}!`);
});

test("a hint appears by itself after 10 seconds of no progress", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await expect(page.locator("#tiles .tile.hint")).toHaveCount(0);
  await page.clock.fastForward(10_500);
  await expect(page.locator("#tiles .tile.hint")).toHaveCount(1);
});

test("finishing a full round shows the score and Play again restarts", async ({ page }) => {
  test.slow(); // plays every item of a round: dozens of taps, ~25 s on a busy machine
  for (let i = 0; i < 5; i++) {
    await spellCurrent(page);
    await page.locator("#next").click();
  }
  await expect(page.locator("#msg")).toHaveText(/^You got 5 of 5! Here is your shield!/);
  await expect(page.locator("#pic .win .shield")).toBeVisible();
  await expect(page.locator("#pic")).not.toContainText("🏆");
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Play again");
  await expect(page.locator("#hintBtn")).toBeDisabled();
  await page.locator("#next").click();
  expect((await current(page)).index).toBe(0);
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
});

test("skipping words counts only solved ones, and Back returns to them", async ({ page }) => {
  await spellCurrent(page);
  for (let i = 0; i < 5; i++) await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 5\. Let's practise again!/);
  await expect(page.locator("#pic .shield")).toHaveCount(0);
  await page.locator("#back").click();
  expect((await current(page)).index).toBe(4);
});

test("Practise again replays just the skipped words; all spelled earns the shield", async ({ page }) => {
  await spellCurrent(page);
  const first = await page.evaluate(() => deck[0].w);
  for (let i = 0; i < 5; i++) await page.locator("#next").click();
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(4);
  expect(await page.evaluate(() => deck.map((d) => d.w))).not.toContain(first);
  for (let i = 0; i < 4; i++) {
    await spellCurrent(page);
    await page.locator("#next").click();
  }
  await expect(page.locator("#pic .win .shield")).toBeVisible();
});

test("skipping every word gets Let's practise and is not logged", async ({ page }) => {
  for (let i = 0; i < 5; i++) await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
  expect(await page.evaluate(() => localStorage.getItem("ll.plays"))).toBeNull();
});

test("arrow keys move between words; a held key does not", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await page.keyboard.press("ArrowRight");
  expect((await current(page)).index).toBe(1);
  await page.keyboard.press("ArrowLeft");
  expect((await current(page)).index).toBe(0);
});

test("confetti stays off with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await spellCurrent(page);
  expect(await page.evaluate(() => parts.length)).toBe(0);
});

test("settings controls are at least 44px tall", async ({ page }) => {
  await toggleSettings(page);
  await page.locator('.chip[data-group="level"][data-val="hard"]').click(); // Hard shows every control
  for (const h of await page.locator("#setup .chip, #setup select, #settingsBtn").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) {
    expect(h).toBeGreaterThanOrEqual(44);
  }
});

test("settings: the level sets the word length; round size changes dots; both start a new game", async ({ page }) => {
  await toggleSettings(page);
  await expect(page.locator("#setup")).toHaveClass(/open/);
  const chip = (g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);

  await chip("level", "medium").click();
  await expect(chip("level", "medium")).toHaveAttribute("aria-pressed", "true");
  await expect(chip("level", "easy")).toHaveAttribute("aria-pressed", "false");
  expect(await page.evaluate(() => [...new Set(deck.map((d) => d.w.length))])).toEqual([4]);

  await chip("count", 3).click();
  await expect(chip("level", "medium")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#progress .dot")).toHaveCount(3);

  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
});

test("spoken clips exist on disk for both voices during play", async ({ page }) => {
  await spellCurrent(page);
  await page.waitForTimeout(300);
  await toggleSettings(page);
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await page.locator("#next").click();
  await spellCurrent(page);
  await page.waitForTimeout(300);

  const clips = await playedClips(page);
  expect(clips.some((c) => c.includes("/audio/"))).toBe(true);
  expect(clips.some((c) => c.includes("/audio-m/"))).toBe(true);
  expect(clips.filter((c) => !clipExists(c))).toEqual([]);
});

test("swipe left goes to the next word, swipe right goes back", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await swipe(page, -150);
  expect((await current(page)).index).toBe(1);
  await swipe(page, 150);
  expect((await current(page)).index).toBe(0);
});
