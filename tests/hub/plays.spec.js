// On-device play log (#25): each app counts finished rounds in localStorage "ll.plays";
// the grown-ups page shows "Played this week" (tests/grownups). Nothing leaves the device.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { openApp, APPS } = require("../helpers");

const GAMES = ["shape-friends", "word-pictures", "number-pals", "sign-spotters", "animal-explorers", "cloud-makers", "animal-detectives", "world-explorer"];
const RENDER = { "word-pictures": "renderWord" }; // the others use renderQuestion

const plays = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("ll.plays") || "null"));
const today = (page) => page.evaluate(() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
});

/** Jump to the last item with `solved` items marked solved, then press Next to reach the finish screen. */
async function finishRound(page, app, solved) {
  await page.evaluate(({ fn, solved }) => {
    states.forEach((s, i) => { s.solved = i < solved; });
    index = deck.length - 1;
    window[fn]();
  }, { fn: RENDER[app] || "renderQuestion", solved });
  await page.locator("#next").click();
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Play again");
}

for (const app of GAMES) {
  test.describe(app, () => {
    test("a finished round is counted once under today's date", async ({ page }) => {
      await openApp(page, app);
      await finishRound(page, app, 3);
      const day = await today(page);
      expect((await plays(page)).days[day][app]).toEqual({ rounds: 1, stars: 3 });

      // Back to the last question and Next to the finish again: still one round
      await page.locator("#back").click();
      await page.locator("#next").click();
      await expect(page.locator("#next")).toHaveAttribute("aria-label", "Play again");
      expect((await plays(page)).days[day][app]).toEqual({ rounds: 1, stars: 3 });

      // Play again and finish: a second round
      await page.locator("#next").click();
      await finishRound(page, app, 2);
      expect((await plays(page)).days[day][app]).toEqual({ rounds: 2, stars: 5 });
    });

    test("leaving mid-round records nothing", async ({ page }) => {
      await openApp(page, app);
      await page.locator("#next").click();
      expect(await plays(page)).toBeNull();
    });

    test("a corrupt log is replaced and old days are dropped", async ({ page }) => {
      await openApp(page, app);
      await page.evaluate(() => localStorage.setItem("ll.plays", "{"));
      await finishRound(page, app, 1);
      expect(Object.keys((await plays(page)).days)).toEqual([await today(page)]);

      await page.evaluate((app) => {
        const old = new Date(); old.setDate(old.getDate() - 31);
        const k = `${old.getFullYear()}-${String(old.getMonth() + 1).padStart(2, "0")}-${String(old.getDate()).padStart(2, "0")}`;
        localStorage.setItem("ll.plays", JSON.stringify({ v: 1, days: { [k]: { [app]: { rounds: 4, stars: 9 } } } }));
      }, app);
      await page.locator("#next").click();
      await finishRound(page, app, 1);
      expect(Object.keys((await plays(page)).days)).toEqual([await today(page)]);
    });

    test("blocked storage never stops play", async ({ page }) => {
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.addInitScript(() => {
        Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } });
      });
      await openApp(page, app);
      await finishRound(page, app, 2);
      expect(errors).toEqual([]);
    });
  });
}

test("every game folder records its own id", () => {
  for (const id of fs.readdirSync(APPS)) {
    const html = fs.readFileSync(path.join(APPS, id, "index.html"), "utf8");
    if (/http-equiv="refresh"/.test(html)) continue; // an old address that only redirects
    expect(html, id).toContain(`recordRound("${id}"`);
  }
});
