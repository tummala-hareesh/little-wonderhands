// The buddy's button never sits on a tile, the title or ⚙, and each of its screens fits without scrolling.
const { test, expect } = require("@playwright/test");
const { openHub } = require("../helpers");

test.skip(({ isMobile }) => isMobile, "sizes are set in the test; run once");
const SIZES = [[320, 568], [375, 667], [390, 844], [568, 320], [667, 375], [844, 390], [768, 1024], [1280, 800]];

/** 21 tiles, as many as the playroom is about to have. */
const fill = (page) => page.evaluate(() => {
  for (let i = 0; APPS.length < 21; i++) APPS.push({ ...APPS[i], id: `fake-${i}` });
  renderTiles(); renderGobar(); fitGrid();
});

/** Things wrong with the open screen: too small, off the screen, over each other, or text cut off. */
const problems = (page) => page.evaluate(() => {
  const root = document.querySelector(".bd-over"), out = [];
  if (root.scrollHeight > root.clientHeight + 1) out.push(`scrolls ${root.scrollHeight}/${root.clientHeight}`);
  const bs = [...root.querySelectorAll("button, input, .bd-say")].map((b) => [b, b.getBoundingClientRect()]);
  bs.forEach(([b, r], i) => {
    const n = b.getAttribute("aria-label") || b.textContent;
    if (b.tagName === "BUTTON" && (r.width < 44 || r.height < 44)) out.push(`${n} small ${r.width}x${r.height}`);
    if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push(`${n} off screen`);
    if (b.scrollWidth > b.clientWidth + 1) out.push(`${n} cut off`);
    bs.slice(i + 1).forEach(([c, q]) => { if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) out.push(`${n} over ${c.getAttribute("aria-label") || c.textContent}`); });
  });
  return out;
});

for (const [w, h] of SIZES) {
  test(`${w}x${h}: beside the tiles in the playroom, and every screen fits`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openHub(page);
    await fill(page);
    const over = await page.evaluate(() => {
      const b = document.getElementById("buddyBtn").getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(document.querySelector("h1"));
      const hit = (r) => b.left < r.right && r.left < b.right && b.top < r.bottom && r.top < b.bottom;
      return { grid: hit(document.getElementById("grid").getBoundingClientRect()), title: hit(range.getBoundingClientRect()), gear: hit(document.getElementById("grownups").getBoundingClientRect()),
        inside: b.right <= innerWidth && b.bottom <= innerHeight && b.top >= 0, big: b.width >= 44 && b.height >= 44 };
    });
    expect(over).toEqual({ grid: false, title: false, gear: false, inside: true, big: true });

    await page.locator("#buddyBtn").click();
    for (const t of ["body", "colour", "eyes", "extra", "mood"]) {
      await page.locator(`[data-tab="${t}"]`).click();
      await page.locator("[data-pick]").last().click();
      expect(await problems(page), t).toEqual([]);
    }
    await page.locator("#bdYes").click();
    await page.clock.fastForward(700);
    await page.locator('[data-name="Pumpkin"]').click();
    expect(await problems(page), "names").toEqual([]);
    await page.locator("#bdHold").dispatchEvent("pointerdown", { button: 0 });
    await page.clock.fastForward(2_100);
    expect(await problems(page), "typing").toEqual([]);
    await page.locator("#bdName").fill("WWWWWWWWWWWW");
    await page.locator(".bd-ok").click();
    await page.clock.fastForward(700);
    await page.locator("#bdYes").click();
    expect(await problems(page), "what do you feel like").toEqual([]);
    await page.locator("#bdGrown").click();
    expect(await problems(page), "ask a grown-up").toEqual([]);
    await page.clock.fastForward(700);
    await page.locator("#bdAsk").click();
    await page.clock.fastForward(700);
    for (const f of ["letters", "numbers", "nature", "how", "friends", "move"]) {
      await page.locator(`[data-page="${f}"]`).click();
      expect(await problems(page), `questions: ${f}`).toEqual([]);
    }
    for (const q of ["mix colours", "count to ten", "make a friend"]) {   // the longest answers
      await page.locator("#bdWonder").fill(q);
      await page.keyboard.press("Enter");
      await page.clock.fastForward(700);
      expect(await problems(page), `answer: ${q}`).toEqual([]);
    }
    await page.locator("#bdBack").click();
    await page.clock.fastForward(700);
    await page.locator("#bdBack").click();
    await page.clock.fastForward(700);
    await page.locator('[data-feel="numbers"]').click();
    await page.clock.fastForward(700);
    await page.locator("[data-game]").nth(1).click();
    expect(await problems(page), "games").toEqual([]);
  });
}

test("with all six choices the screen still fits the smallest phones", async ({ page }) => {
  for (const [w, h] of [[320, 568], [568, 320]]) {
    await page.setViewportSize({ width: w, height: h });
    await openHub(page);
    await page.evaluate(() => { CATALOGUE.push({ ...CATALOGUE[0], id: "f", k: ["C14.1"], find: [] }); });
    await page.evaluate(() => localStorage.setItem("ll.buddy", '{"v":1,"name":"Maple"}'));
    await page.locator("#buddyBtn").click();
    await expect(page.locator("[data-feel]")).toHaveCount(6);
    expect(await problems(page)).toEqual([]);
  }
});

test("motion: calm, and none at all when the device asks for less", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openHub(page, { clock: false });
  const moving = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => a.effect.getTiming().duration));
  const on = await moving();
  expect(on.length).toBeGreaterThan(0);
  expect(Math.min(...on)).toBeGreaterThan(1000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await moving()).toEqual([]);
});
