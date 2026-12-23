// A right answer hears that it is right: "Correct!", "That's right!", "You got it!" or a "Well done!" (owner 2026-12-22).
// "Good job!" is kept for "Good job! Let's practise again.", so the two never sound alike.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { openApp, ROOT } = require("../helpers");

const GAMES = fs.readdirSync(path.join(ROOT, "apps")).filter((d) => fs.existsSync(path.join(ROOT, "apps", d, "index.html")) && fs.existsSync(path.join(ROOT, "tests", d))).sort();
// No single right answer here: a feeling is a "maybe", and a guess that didn't match is a discovery.
const NEVER_CORRECT = ["feeling-friends", "test-it-lab"];

for (const id of GAMES) {
  test(`${id}: praise says it is right, and never does where nothing is wrong`, async ({ page, isMobile }) => {
    test.skip(isMobile, "the same tables on every screen; run once");
    await openApp(page, id);
    const { praise, said, open } = await page.evaluate(() => ({
      praise: PRAISE,
      said: PRAISE.map((_, i) => clipText(`p-${i}`)),
      open: typeof pickPraise === "function" ? [...Array(60)].map(() => PRAISE[pickPraise(true)]) : null,
    }));
    expect(said, "the clips say the same words").toEqual(praise);
    expect(new Set(praise).size).toBe(5);
    expect(praise).toContain("Well done!");
    expect(praise.join(" ")).not.toMatch(/good job|wrong/i);
    if (NEVER_CORRECT.includes(id)) {
      expect(praise.join(" ")).not.toMatch(/correct|right|got it/i);
      return;
    }
    expect(praise.slice(0, 4)).toEqual(["Correct!", "That's right!", "You got it!", "Well done!"]);
    expect([...new Set(open)].sort()).toEqual(praise.slice(3).sort());
  });
}
