// Tests every game with Easy | Medium | Hard needs in the same way: the choice is remembered, new words exist in both
// voices, and new screens fit small phones. Used by tests/<game>/levels.spec.js.
const { test, expect } = require("@playwright/test");
const { openApp, skipIntro, clipExists, toggleSettings, fitProblems } = require("./helpers");

const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const PARTS = ["header", "#prompt", "#stage > *", "#msg", "#choices", ".buttons", ".arrow"];
const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
const said = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));
const clear = (page) => page.evaluate(() => { window.__clips.length = 0; });

/** first: the level nobody chose; only: modes offered on Hard alone; mix: the mode that mixes; note: part of Hard's line. */
function remembered(app, { first, only, mix = "all", note, typeOf = {} }) {
  test("levels: the game's own first level until a grown-up chooses, then remembered", async ({ page }) => {
    await openApp(page, app, { seed: 5 });
    expect(await page.evaluate(() => level)).toBe(first);
    await toggleSettings(page);
    await expect(chip(page, "level", first)).toHaveAttribute("aria-pressed", "true");
    for (const v of only) await expect(chip(page, "mode", v)).toBeHidden();
    await chip(page, "level", "hard").click();
    await expect(page.locator("#levelNote")).toContainText(note);
    for (const v of only) {
      await chip(page, "mode", v).click();
      expect(await page.evaluate(() => [...new Set(deck.map((q) => q.type))])).toEqual([typeOf[v] || v]);
    }
    await page.reload();
    await skipIntro(page);
    expect(await page.evaluate(() => level)).toBe("hard");
    await toggleSettings(page);
    await chip(page, "mode", only[0]).click();
    await chip(page, "level", "easy").click(); // Hard's own game goes away with Hard
    expect(await page.evaluate(() => mode)).toBe(mix);
    await expect(chip(page, "mode", mix)).toHaveAttribute("aria-pressed", "true");
  });
}
function voices(app, clips) {
  test("the new words exist in both voices", async () => {
    for (const c of clips) for (const v of ["audio", "audio-m"]) expect(clipExists(`/apps/${app}/${v}/${c}.wav`), `${v}/${c}`).toBe(true);
  });
}
/** cases: [{ name, set(page) }]: each puts one new screen up. SHOTS=<folder> also saves a picture of each. */
function fits(app, cases, { parts = PARTS, targets } = {}) {
  for (const [w, h] of [[320, 568], [360, 640], [568, 320], [768, 1024]]) {
    test(`new screens fit ${w}×${h}, everything big enough to tap`, async ({ page, isMobile }) => {
      test.skip(isMobile, "viewport set explicitly; run once");
      await page.setViewportSize({ width: w, height: h });
      await openApp(page, app, { seed: 5 });
      const out = [];
      for (const { name, set } of cases) {
        await set(page);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${app}-${w}-${name}.png` });
        out.push(...(await fitProblems(page, parts, targets)).map((x) => `${name}: ${x}`));
      }
      expect([...new Set(out)]).toEqual([]);
    });
  }
}
module.exports = { TAP_GAP, chip, said, clear, remembered, voices, fits };
