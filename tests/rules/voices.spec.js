// The voice menu lists only the two recorded voices, Girl and Boy (owner, 2026-12-22): never the device's own voices,
// even on a device that has many. Device speech is only a fallback for a clip that is missing or won't play.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { test, expect } = require("@playwright/test");
const { prepare, ROOT } = require("../helpers");

const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const PAGES = ["micro-apps/index.html", ...fs.readdirSync(path.join(ROOT, "apps")).map((d) => `apps/${d}/index.html`)]
  .filter((f) => fs.existsSync(path.join(ROOT, f)) && read(f).includes('id="voice"'));

test("no page or script reaches for the device's list of voices", () => {
  expect(PAGES.length).toBeGreaterThan(13);
  for (const f of [...PAGES, "hub/buddy.js"]) expect(read(f), f).not.toMatch(/getVoices|onvoiceschanged|"dev:/);
});

test("every script on every page can run (a doubled <script> tag once broke one)", () => {
  for (const f of PAGES) for (const m of read(f).matchAll(/<script>([\s\S]*?)<\/script>/g)) expect(() => new vm.Script(m[1]), f).not.toThrow();
});

for (const f of PAGES) {
  test(`${f}: the voice menu is Girl and Boy, on a device with voices of its own`, async ({ page, isMobile }) => {
    test.skip(isMobile, "the same page on both; run once");
    await page.clock.install();
    await prepare(page);
    await page.addInitScript(() => {
      window.speechSynthesis.getVoices = () => ["Zarvox", "Google US English", "Samantha"].map((name) => ({ name, lang: "en-US" }));
    });
    await page.goto("/" + f);
    await page.clock.fastForward(3_000);
    await page.evaluate(() => { if (speechSynthesis.onvoiceschanged) speechSynthesis.onvoiceschanged(); });
    await expect(page.locator("#voice option")).toHaveText(["Girl", "Boy"]);
    await expect(page.locator("#voice")).toHaveValue("girl");
  });
}
