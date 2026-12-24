// One website (owner 2026-12-24): / is the welcome page; the games, Practise it together, Build it for real and About have
// addresses of their own, and the old addresses still work.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { prepare, ROOT } = require("../helpers");

test.skip(({ isMobile }) => isMobile, "doesn't depend on the device; run once");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const GAMES = fs.readdirSync(path.join(ROOT, "apps")).filter((d) => !/http-equiv="refresh"/.test(read(`apps/${d}/index.html`)));

test("old addresses forward, filters and all", async ({ page }) => {
  await prepare(page);
  await page.goto("/welcome/index.html#support");
  await expect(page).toHaveURL(/^http:\/\/[^/]+\/index\.html#support$/);
  await expect(page.locator("#support")).toBeVisible();
  await page.goto("/grownups/index.html?q=snow");
  await expect(page).toHaveURL(/\/practise-it-together\/index\.html\?q=snow$/);
  await expect(page.locator("#q")).toHaveValue("snow");
  for (const d of ["welcome", "grownups"]) expect(fs.readdirSync(path.join(ROOT, d)), d).toEqual(["index.html"]);
});

test("a child never lands on a page with links out: every game goes home to the playroom", () => {
  expect(GAMES.length).toBe(21);
  for (const id of GAMES) {
    const links = [...read(`apps/${id}/index.html`).matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((m) => m[1]);
    expect(links, id).toEqual(["../../micro-apps/index.html"]);
  }
  const hub = read("micro-apps/index.html"), panel = hub.indexOf('id="panel"');
  for (const m of hub.matchAll(/<a\b[^>]*href=/g)) expect(m.index, "playroom links sit behind the 2 s hold").toBeGreaterThan(panel);
});

test("About: one page for the project and the developer, with links only inside the site", async ({ page }) => {
  await prepare(page);
  await page.goto("/about/index.html");
  await expect(page.locator("h1")).toHaveText("About Little Wonderhands");
  await expect(page.locator("#project h2")).toHaveText("The project");
  await expect(page.locator("#developer h2")).toHaveText("The developer");
  for (const h of await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")))) {
    expect(h).toMatch(/^\.\.\//);
    expect(fs.existsSync(path.join(ROOT, "about", h.split("#")[0])), h).toBe(true);
  }
  for (const [width, height] of [[320, 640], [568, 320], [820, 1180], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}`).toBeLessThanOrEqual(0);
  }
  const small = await page.locator("a").evaluateAll((as) => as.filter((a) => a.getBoundingClientRect().height < 44).map((a) => a.textContent));
  expect(small).toEqual([]);
});
