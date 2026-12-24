// Grown-ups pages, owner decisions 2026-12-17:
//   · which prints show, and in what order, is set in one file: hub/extras-config.js (a game left out shows all);
//   · a page that doesn't fit one phone screen continues on page 2, 3… (extras/index.html?page=2).
// The pages follow the four steps (2026-12-22): prints 6 to a page, then the ideas, then the projects, 3 folded cards to
// a page. The book goes after leftover prints, or under 1–2 ideas, or on a last page of its own.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { test, expect } = require("@playwright/test");
const { prepare, ROOT } = require("../helpers");

const CONFIG = path.join(ROOT, "hub", "extras-config.js");
const readConfig = () => {
  const box = {};
  vm.runInNewContext(fs.readFileSync(CONFIG, "utf8"), box);
  return box.EXTRAS_PRINTS;
};
const hubApps = () => {
  const html = fs.readFileSync(path.join(ROOT, "micro-apps", "index.html"), "utf8");
  return vm.runInNewContext(html.match(/const APPS = (\[[\s\S]*?\n\]);/)[1]);
};
const WITH_EXTRAS = hubApps().filter((a) => a.extras);

test("the config names only real games and real print files", () => {
  const config = readConfig();
  expect(config && typeof config).toBe("object");
  for (const [id, names] of Object.entries(config)) {
    expect(WITH_EXTRAS.map((a) => a.id), id).toContain(id);
    expect(names.length, id).toBeGreaterThan(0);
    expect(new Set(names).size, `${id}: no print twice`).toBe(names.length);
    for (const n of names) {
      expect(fs.existsSync(path.join(ROOT, "apps", id, "extras", `print-${n}.html`)), `${id}: print-${n}.html`).toBe(true);
    }
  }
});

test("the config is published with the site", () => {
  const script = fs.readFileSync(path.join(ROOT, "tools", "build-site.sh"), "utf8");
  expect(script).toMatch(/SITE_PATHS=\([^)]*\bhub\b/);
});

for (const app of WITH_EXTRAS) {
  test(`${app.name}: the prints shown follow the config`, async ({ page }) => {
    await prepare(page);
    await page.goto(`/apps/${app.id}/extras/index.html`);
    const all = await page.evaluate(() => PRINTS.map((p) => p.href));
    const chosen = readConfig()[app.id];
    const want = chosen ? chosen.map((n) => `print-${n}.html`) : all;
    const shown = await page.locator("#prints a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    expect(shown).toEqual(want.slice(0, 6));
  });
}

// A stub of Shape Friends' page with more prints and cards than fit one page.
async function stubBig(page, { prints = 8, crafts = 9 } = {}) {
  const dir = path.join(ROOT, "apps", "shape-friends", "extras");
  let html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  html = html.replace("const PRINTS = [", "const PRINTS = [" + Array.from({ length: prints - 5 }, (_, i) =>
    `{ href: "print-extra-${i + 1}.html", name: "Extra ${i + 1}", kind: "Test", art: '<circle cx="50" cy="50" r="30"/>' },`).join(""));
  html = html.replace(/\nconst CRAFTS = \[/, "\nconst CRAFTS = [" + Array.from({ length: crafts - 3 }, (_, i) =>
    `{ e: "⭐", name: "Card ${i + 1}", from: "Flat shapes", need: ["paper", "crayons"], steps: ["Draw.", "Talk."] },`).join(""));
  html = html.replace(/\nconst ACTIVITIES = \[[\s\S]*?\n\];/, "\nconst ACTIVITIES = [];");   // only the stub cards count here
  const names = ["flat-shapes", "solid-shapes", "match-shapes", "build-a-truck", "shape-hunt",
    ...Array.from({ length: prints - 5 }, (_, i) => `extra-${i + 1}`)];
  await page.route("**/apps/shape-friends/extras/index.html*", (r) => r.fulfill({ contentType: "text/html", body: html }));
  await page.route("**/hub/extras-config.js", (r) => r.fulfill({ contentType: "text/javascript",
    body: `var EXTRAS_PRINTS = { "shape-friends": ${JSON.stringify(names)} };` }));
}

test("more than fits: the rest continue on page 2, 3…, every page fits a phone, Next and Back work", async ({ page, isMobile }) => {
  await prepare(page);
  await stubBig(page, { prints: 8, crafts: 9 });   // p1: 6 prints; p2: 2 prints + the book; p3, p4, p5: 3 cards each
  await page.goto("/apps/shape-friends/extras/index.html");
  await expect(page.locator("#prints a")).toHaveCount(6);
  await expect(page.locator(".card")).toHaveCount(0);
  await expect(page.locator(".book")).toBeHidden();
  await expect(page.locator(".pager")).toContainText("Page 1 of 5");
  await expect(page.locator('#steps [aria-current="step"]')).toHaveText("Print");

  await page.locator(".pager a.next").click();
  await expect(page).toHaveURL(/[?&]page=2\b/);
  await expect(page.locator("#prints a")).toHaveCount(2);
  await expect(page.locator("#prints a").first()).toHaveAttribute("href", "print-extra-2.html");   // extra-1 is print 6, on page 1
  await expect(page.locator(".book")).toBeVisible();

  await page.locator(".pager a.next").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/[?&]page=3\b/);
  await expect(page.locator("#printsTitle")).toBeHidden();
  await expect(page.locator("#crafts details")).toHaveCount(3);
  await expect(page.locator('#steps [aria-current="step"]')).toHaveText("Build it real");
  await page.goto("/apps/shape-friends/extras/index.html?page=5");
  await expect(page.locator(".pager a.next")).toHaveCount(0);

  for (let n = 5; n >= 1; n--) {
    await expect(page.locator(".pager")).toContainText(`Page ${n} of 5`);   // the page has loaded
    if (isMobile) {
      // The web font may not load, and some devices' own font is wide (GitHub's machines, for one).
      await page.addStyleTag({ content: '* { font-family: "DejaVu Sans", Verdana, sans-serif !important; }' });
      const { bottom, height } = await page.evaluate(() =>
        ({ bottom: document.querySelector("main").getBoundingClientRect().bottom, height: innerHeight }));
      expect(bottom, `page ${n} fits a phone`).toBeLessThanOrEqual(height);
    }
    if (n > 1) await page.locator(".pager a.prev").click();
  }
  await expect(page.locator(".pager")).toContainText("Page 1 of 5");
  await expect(page.locator(".pager a.prev")).toHaveCount(0);
});

test("the step links open the page where a step starts, and ?step= does the same", async ({ page }) => {
  await prepare(page);
  // Five prints, so that they fill page 1 alone, whatever the owner shows today.
  await page.route("**/hub/extras-config.js", (r) => r.fulfill({ contentType: "text/javascript",
    body: 'var EXTRAS_PRINTS = { "shape-friends": ["flat-shapes", "solid-shapes", "match-shapes", "build-a-truck", "shape-hunt"] };' }));
  await page.goto("/apps/shape-friends/extras/index.html");
  await page.locator("#steps a", { hasText: "Build it real" }).click();
  await expect(page.locator("#crafts .card")).toHaveCount(3);
  await page.goto("/apps/shape-friends/extras/index.html?step=do");
  await expect(page.locator("#activities .card")).toHaveCount(2);
  await expect(page.locator(".book")).toBeVisible();   // 1 or 2 ideas leave room for the book
  await page.goto("about:blank");
  await page.goto("/apps/shape-friends/extras/index.html?page=2#craftTitle");   // a link to a heading, whatever page it is on
  await expect(page.locator("#crafts .card")).toHaveCount(3);
  await page.goto("/apps/shape-friends/extras/index.html?step=nonsense");
  await expect(page.locator(".pager")).toContainText("Page 1 of");
});

test("a page number out of range shows page 1", async ({ page }) => {
  await prepare(page);
  await stubBig(page);
  for (const q of ["?page=99", "?page=0", "?page=x"]) {
    await page.goto(`/apps/shape-friends/extras/index.html${q}`);
    await expect(page.locator(".pager"), q).toContainText("Page 1 of");
    await expect(page.locator("#prints a"), q).toHaveCount(6);
  }
});

test("with no config file, every print shows", async ({ page }) => {
  await prepare(page);
  await page.route("**/hub/extras-config.js", (r) => r.fulfill({ status: 404, body: "" }));
  await page.goto("/apps/shape-friends/extras/index.html");
  const all = await page.evaluate(() => PRINTS.length);
  await expect(page.locator("#prints a")).toHaveCount(Math.min(all, 6));
});

test("the book always shows exactly once, on a last page of its own when nothing else has room", async ({ page }) => {
  await prepare(page);
  await stubBig(page, { prints: 5, crafts: 3 });
  await page.goto("/apps/shape-friends/extras/index.html?page=3");
  await expect(page.locator(".pager")).toContainText("Page 3 of 3");
  await expect(page.locator(".book")).toBeVisible();
  await expect(page.locator(".card")).toHaveCount(0);
  for (const app of WITH_EXTRAS) {
    await page.goto(`/apps/${app.id}/extras/index.html?page=1`);
    expect(await page.evaluate(() => PAGES.filter((p) => p.book).length), app.id).toBe(1);
  }
});

// Owner 2026-12-24: the three sections look modern and fit the device by themselves: no half-empty screens.
for (const [name, width, height] of [["phone", 390, 844], ["upright tablet", 820, 1180], ["tablet on its side", 1180, 820], ["computer", 1366, 768], ["big screen", 1920, 1080]]) {
  test(`the cards fill a ${name}, with nothing cut off or on top of each other`, async ({ page, isMobile }) => {
    test.skip(isMobile, "sets its own sizes; run once");
    await prepare(page);
    await page.setViewportSize({ width, height });
    for (const step of ["print", "do", "build"]) {
      await page.goto(`/apps/shape-friends/extras/index.html?step=${step}`);
      const r = await page.evaluate(() => {
        const shown = (s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length), box = (e) => e.getBoundingClientRect();
        const cards = shown(".prints li, .card"), w = document.documentElement.clientWidth;
        const area = cards.reduce((n, c) => n + box(c).width * box(c).height, 0);
        const over = cards.some((a, i) => cards.slice(i + 1).some((b) => box(a).left < box(b).right - 1 && box(b).left < box(a).right - 1 && box(a).top < box(b).bottom - 1 && box(b).top < box(a).bottom - 1));
        const cut = shown(".prints b, .card b, .card .btn").filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent);
        // The tallest strip of the page with nothing in it, from the top bar down to the bottom.
        const rows = shown(".top, .start, main h2, main h2 + p, .prints li, .card, #pack, .pager, .note").map(box).sort((a, b) => a.top - b.top);
        let end = 0, gap = 0;
        for (const b of rows) { gap = Math.max(gap, b.top - end); end = Math.max(end, b.bottom); }
        return { gap: Math.max(gap, innerHeight - end), bottom: Math.round(box(document.querySelector("main")).bottom), sideways: document.documentElement.scrollWidth - w, share: area / (w * innerHeight), over, cut };
      });
      expect(r.bottom, `${step} fits the screen`).toBeLessThanOrEqual(height + 1);
      expect(r.bottom, `${step} reaches the bottom`).toBeGreaterThanOrEqual(height - 1);
      expect(r.gap, `${step}: no empty strip`).toBeLessThanOrEqual(24);
      // On a phone a wide font needs more lines for the words above the cards, so they get a little less.
      expect(r.share, `${step}: cards take the room`).toBeGreaterThan(name === "phone" ? 0.3 : 0.38);
      expect({ sideways: r.sideways, over: r.over, cut: r.cut }, step).toEqual({ sideways: 0, over: false, cut: [] });
    }
  });
}
