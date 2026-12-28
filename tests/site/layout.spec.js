// One website (owner 2026-12-24): / is the welcome page; the games, Do it together, Build it together and About have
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
  expect(GAMES.length).toBe(22);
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

test("one menu on every page for grown-ups, with the page you are on marked, on any screen", async ({ page }) => {
  const { withMenu, menu, CSS, ITEMS, PAGES } = require("../../tools/site-menu");
  expect(ITEMS.map((i) => i.name)).toEqual(["Home", "Play", "Do it together", "Build it together", "About"]);
  for (const f of Object.keys(PAGES)) expect(withMenu(read(f), f) === read(f), `${f}: run node tools/site-menu.js`).toBe(true);
  for (const [f, up] of [["build-it-for-real/index.html", "../"], ["build-it-for-real/shape-friends/box-truck/index.html", "../../../"]]) {
    expect(read(f), f).toContain(CSS); expect(read(f), f).toContain(menu(up, "build"));
  }
  await prepare(page);
  for (const [f, now] of [["index.html", "Home"], ["practise-it-together/index.html", "Do it together"], ["build-it-for-real/index.html", "Build it together"], ["about/index.html", "About"]]) {
    await page.goto("/" + f);
    await expect(page.locator('.site nav [aria-current="page"]')).toHaveText(now);
    for (const [width, height] of [[320, 568], [390, 844], [568, 320], [768, 1024], [900, 700], [1366, 768]]) {
      await page.setViewportSize({ width, height });
      const bad = await page.locator(".site nav a").evaluateAll((as) => as.filter((a) => {
        const r = a.getBoundingClientRect();
        return r.left < 0 || r.right > innerWidth + 0.5 || r.height < 44 || r.width < 44 || a.scrollWidth > a.clientWidth + 1;
      }).map((a) => a.textContent));
      expect(bad, `${f} at ${width}×${height}`).toEqual([]);
    }
  }
});

test("Play: a child sees no way to the website; the grown-ups corner has all of it", async ({ page }) => {
  await prepare(page);
  await page.goto("/micro-apps/index.html");
  await expect(page.locator(".tile").first()).toBeVisible();
  await expect(page.locator("a:visible")).toHaveCount(0);
  const gear = page.locator("#grownups");
  await gear.click();
  await expect(page.locator("#holdHint")).toHaveText("Grown-ups: hold ⚙️ for 2 seconds");
  await expect(page.locator("a:visible")).toHaveCount(0);
  await gear.dispatchEvent("pointerdown", { button: 0, pointerId: 1 });
  await expect(page.locator("#panel")).toBeVisible({ timeout: 5000 });
  expect(await page.locator("#panel a:visible").evaluateAll((as) => as.map((a) => a.getAttribute("href")))).toEqual(
    ["../index.html", "../practise-it-together/index.html", "../build-it-for-real/index.html", "../about/index.html"]);
  await page.locator("#panel a.main").click();
  await expect(page.locator("h1")).toContainText("A big hand");
});
