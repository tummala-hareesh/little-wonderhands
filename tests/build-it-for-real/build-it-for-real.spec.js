// Build it for Real (build-it-for-real/, made by tools/build-it-for-real.js): swipe tiles and a page for each project.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { prepare, ROOT } = require("../helpers");
const { games, pages, stale, prompts, pictureFor, SRC } = require("../../tools/build-it-for-real");
const { STYLE } = require("../../tools/build-it-for-real/projects");

const LIST = games(), BASE = "/build-it-for-real/", ALL = LIST.flatMap((g) => g.projects.map((p) => ({ g, p, url: `${BASE}${g.id}/${p.id}/index.html` })));
const READY = ALL.filter((x) => x.p.plan);
const read = (url) => fs.readFileSync(path.join(ROOT, url), "utf8");
test.beforeEach(async ({ page }) => { await prepare(page); });

test.describe("files", () => {
  test.skip(({ isMobile }) => isMobile, "doesn't depend on the device; run once");

  test("the pages are up to date (run `node tools/build-it-for-real.js`)", () => { expect(stale()).toEqual([]); });

  test("a tile for every game, and a page for every project with all its steps and things to gather", () => {
    const home = read(BASE + "index.html");
    expect(LIST).toHaveLength(21);
    for (const { g, p, url } of ALL) {
      expect(home).toContain(`href="${g.id}/${p.id}/index.html"`);
      expect(read(url).match(/<li class="step">/g), url).toHaveLength(p.steps.length);
      expect(read(url).match(/type="checkbox"/g), url).toHaveLength(p.need.length);
    }
  });

  test("every link lands on a page of this site, by a relative link that names its file", () => {
    for (const f of pages().keys()) {
      const html = read(BASE + f), body = html.slice(html.indexOf("<body>"));
      for (const [, href] of body.matchAll(/href="([^"]+)"/g)) {
        if (href.startsWith("#")) { expect(body, `${f} ${href}`).toContain(`id="${href.slice(1)}"`); continue; }
        expect(href, f).not.toMatch(/^[a-z]+:|^\//i);
        const [file, id] = href.split("#"), to = path.join(SRC, path.dirname(f), file);
        expect(fs.existsSync(to) && fs.statSync(to).isFile(), `${f} → ${href}`).toBe(true);
        if (id) expect(fs.readFileSync(to, "utf8"), href).toContain(`id="${id}"`);
      }
    }
  });

  test("pictures: labelled unless a real photo, small, no hidden details, and each fills a spot", () => {
    const spots = new Set(ALL.flatMap(({ p }) => ["main", ...p.steps.keys()].map((s) => `${p.key}-${s === "main" ? s : s + 1}`)));
    const dir = path.join(SRC, "pictures");
    for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
      expect(f).toMatch(/\.(photo|ai)\.webp$/);
      expect(spots.has(f.replace(/\.(photo|ai)\.webp$/, "")), f).toBe(true);
      const data = fs.readFileSync(path.join(dir, f));
      expect(data.length, f).toBeLessThan(400000);
      expect(data.includes("EXIF") || data.includes("XMP "), `${f} carries hidden details`).toBe(false);
    }
    for (const { p, url } of ALL) {
      const kinds = ["main", ...p.steps.keys()].map((s) => pictureFor(p, s === "main" ? s : String(s + 1)).kind);
      const html = read(url);
      expect((html.match(/>AI picture</g) || []).length, url).toBe(kinds.filter((k) => k === "ai").length);
      if (p.plan) expect(kinds, `${url} is complete`).not.toContain("none");
    }
  });

  test("prompts: one for each spot of the finished projects, with no faces and no words in the picture", () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ll-prompts-")), "prompts.html");
    const list = prompts(file);
    expect(list).toHaveLength(READY.reduce((n, { p }) => n + p.steps.length + 1, 0));
    expect(STYLE).toMatch(/never faces/); expect(STYLE).toMatch(/No words/);
    fs.rmSync(path.dirname(file), { recursive: true });
  });
});

test("tiles: buttons, arrow keys and the pictures below move between games, and round the end", async ({ page }) => {
  await page.goto(BASE + "index.html");
  const count = page.locator(".count");
  await expect(count).toHaveText("Game 1 of 21");
  await page.locator("#next").click(); await expect(count).toHaveText("Game 2 of 21");
  await page.locator("#prev").click(); await expect(count).toHaveText("Game 1 of 21");
  await page.locator("#prev").click(); await expect(count).toHaveText("Game 21 of 21");
  await page.locator(".rail").focus(); await page.keyboard.press("ArrowLeft"); await expect(count).toHaveText("Game 20 of 21");
  await page.getByRole("button", { name: LIST[5].name }).click(); await expect(count).toHaveText("Game 6 of 21");
  await page.locator(`#${LIST[5].id} a`).first().click();
  await expect(page.locator("h1")).toHaveText(LIST[5].projects[0].name);
  await page.locator("footer").getByRole("link", { name: "Build it for real" }).click();
  await expect(count).toHaveText("Game 6 of 21");
});

test("steps go down one page, with picture and words swapping sides", async ({ page }) => {
  await page.goto(READY[0].url);
  const sides = await page.locator(".step").evaluateAll((all) => all.map((s) =>
    s.querySelector(".pic").getBoundingClientRect().left < s.querySelector(".t").getBoundingClientRect().left ? "left" : "right"));
  expect(sides).toEqual(["left", "right", "left", "right"]);
});

test("the timer starts at the planned time, runs, pauses and says when time is up", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-24T10:00:00") });
  await page.clock.pauseAt(new Date("2026-12-24T10:00:01")); // only the test moves the clock
  const { p, url } = READY[0], minutes = p.plan.ready + p.plan.min.reduce((a, b) => a + b, 0);
  await page.goto(url);
  await expect(page.locator("#time")).toHaveText(`${minutes}:00`);
  await page.locator("#tick").click(); await page.clock.runFor(60000);
  await expect(page.locator("#time")).toHaveText(`${minutes - 1}:00`);
  await page.locator("#tick").click(); await page.clock.runFor(60000);
  await expect(page.locator("#time")).toHaveText(`${minutes - 1}:00`);
  await page.locator("#tick").click(); await page.clock.fastForward(minutes * 60000);
  await expect(page.locator("#tell")).toContainText("That's the time!");
});

const PAGES = [BASE + "index.html", ...ALL.map((x) => x.url)], PARTS = 4;
for (let part = 0; part < PARTS; part++) test(`every page fits a 320 px phone and a small sideways one, with big enough buttons (${part + 1} of ${PARTS})`, async ({ page }) => {
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  const sizes = [[320, 640], [568, 320]];
  for (const url of PAGES.filter((_, i) => i % PARTS === part)) {
    await page.goto(url);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const bad = await page.evaluate(() => [
        ...(document.documentElement.scrollWidth > innerWidth ? ["sideways scrolling"] : []),
        ...[...document.querySelectorAll("a, button, label")].filter((e) => { const r = e.getBoundingClientRect(); return e.getClientRects().length && (r.height < 43.5 || r.width < 43.5); }).map((e) => "small: " + e.textContent.trim()),
        ...[...document.querySelectorAll("h1, .step p, .step h3, .who, .bar li, .tile a, .btn")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => "cut off: " + e.textContent.trim())]);
      expect(bad, `${url} at ${width}`).toEqual([]);
    }
  }
  expect(errors).toEqual([]);
});

test("evening mode, chosen on Practise it together, works here too, and nothing but the font is asked of anyone else", async ({ page }) => {
  const asked = []; page.on("request", (r) => { if (/^http/.test(r.url()) && new URL(r.url()).hostname !== "127.0.0.1") asked.push(new URL(r.url()).host); });
  await page.goto("/practise-it-together/index.html");
  await page.getByRole("button", { name: "On", exact: true }).click();
  for (const url of [READY[0].url, BASE + "index.html"]) {
    await page.goto(url);
    await expect(page.locator("html")).toHaveAttribute("data-evening", "");
  }
  expect(new Set(asked)).toEqual(new Set(["fonts.googleapis.com"]));
});

test("works from disk (file://): tile to project, next project, and back to the games", async ({ page }) => {
  await page.goto("file://" + path.join(ROOT, BASE, "index.html"));
  await page.locator(`#${LIST[0].id} a`).first().click();
  await expect(page.locator("h1")).toHaveText(LIST[0].projects[0].name);
  await page.getByRole("link", { name: /^Next:/ }).click();
  await expect(page.locator("h1")).toHaveText(LIST[0].projects[1].name);
  await page.locator("footer").getByRole("link", { name: "Build it for real" }).click();
  await page.locator("header").getByRole("link", { name: "Play", exact: true }).click();
  await expect(page.locator(".tile")).toHaveCount(fs.readdirSync(path.join(ROOT, "apps")).filter((d) => fs.existsSync(path.join(ROOT, "apps", d, "audio"))).length);
});
