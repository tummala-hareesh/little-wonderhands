// The Build it for Real pages (tools/build-real.js): built into a temp folder and used as a visitor would.
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { games, site, prompts, pictureFor, SRC, MAIN } = require("../../tools/build-real.js");
const { STYLE } = require("../../build-real/projects.js");

const LIST = games(), ALL = LIST.flatMap((g) => g.projects.map((p) => ({ g, p, url: `/${g.id}/${p.id}/` })));
const READY = ALL.filter((x) => x.p.plan);
let out, server, base;

test.beforeAll(async () => {
  out = fs.mkdtempSync(path.join(os.tmpdir(), "ll-build-real-"));
  site(out);
  const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp" };
  server = http.createServer((q, r) => {
    let f = path.join(out, decodeURIComponent(q.url.split(/[?#]/)[0]));
    if (f.endsWith(path.sep)) f = path.join(f, "index.html");
    if (!f.startsWith(out) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "content-type": types[path.extname(f)] || "text/plain" }); r.end(fs.readFileSync(f));
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.afterAll(async () => { server.closeAllConnections(); await new Promise((ok) => server.close(ok)); fs.rmSync(out, { recursive: true, force: true }); });
test.beforeEach(async ({ page }) => { await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort()); });

test.describe("files", () => {
  test.skip(({ isMobile }) => isMobile, "doesn't depend on the device; run once");

  test("a tile for every game, and a page for every project with all its steps and things to gather", () => {
    const home = fs.readFileSync(path.join(out, "index.html"), "utf8");
    expect(LIST).toHaveLength(21);
    for (const { p, url } of ALL) {
      expect(home).toContain(`href=".${url}"`.replace("./", ""));
      const html = fs.readFileSync(path.join(out, url, "index.html"), "utf8");
      expect(html.match(/<li class="step">/g), url).toHaveLength(p.steps.length);
      expect(html.match(/type="checkbox"/g), url).toHaveLength(p.need.length);
    }
  });

  test("every link lands: its own pages exist, and pages of the main site exist in this repository", () => {
    const root = path.join(__dirname, "..", "..");
    for (const f of ["index.html", ...ALL.map((x) => x.url.slice(1) + "index.html")]) {
      const html = fs.readFileSync(path.join(out, f), "utf8").replace(/<head>[\s\S]*?<\/head>/, "");
      for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
        if (href.startsWith("#")) { expect(html, `${f} ${href}`).toContain(`id="${href.slice(1)}"`); continue; }
        const own = !href.startsWith("http");
        if (!own) expect(href.startsWith(MAIN), `${f} links outside: ${href}`).toBe(true);
        const to = (own ? path.join(out, path.dirname(f), href.split("#")[0]) : path.join(root, href.slice(MAIN.length).split("?")[0]));
        expect(fs.existsSync(to) && (fs.statSync(to).isFile() || fs.existsSync(path.join(to, "index.html"))), `${f} → ${href}`).toBe(true);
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
      const html = fs.readFileSync(path.join(out, url, "index.html"), "utf8");
      expect((html.match(/>AI picture</g) || []).length, url).toBe(kinds.filter((k) => k === "ai").length);
      if (p.plan) expect(kinds, `${url} is complete`).not.toContain("none");
    }
  });

  test("prompts: one for each spot of the finished projects, with no faces and no words in the picture", () => {
    const list = prompts(path.join(out, "prompts.html"));
    expect(list).toHaveLength(READY.reduce((n, { p }) => n + p.steps.length + 1, 0));
    expect(STYLE).toMatch(/never faces/); expect(STYLE).toMatch(/No words/);
    fs.rmSync(path.join(out, "prompts.html"));
  });

  test("never clears a folder it didn't make", () => {
    const mine = fs.mkdtempSync(path.join(os.tmpdir(), "ll-mine-"));
    fs.writeFileSync(path.join(mine, "keep.txt"), "x");
    expect(() => site(mine)).toThrow(/not empty/);
    expect(fs.existsSync(path.join(mine, "keep.txt"))).toBe(true);
    fs.rmSync(mine, { recursive: true });
  });
});

test("tiles: buttons, arrow keys and the pictures below move between games, and round the end", async ({ page }) => {
  await page.goto(base + "/");
  const count = page.locator(".count");
  await expect(count).toHaveText("Game 1 of 21");
  await page.locator("#next").click(); await expect(count).toHaveText("Game 2 of 21");
  await page.locator("#prev").click(); await expect(count).toHaveText("Game 1 of 21");
  await page.locator("#prev").click(); await expect(count).toHaveText("Game 21 of 21");
  await page.locator(".rail").focus(); await page.keyboard.press("ArrowLeft"); await expect(count).toHaveText("Game 20 of 21");
  await page.getByRole("button", { name: LIST[5].name }).click(); await expect(count).toHaveText("Game 6 of 21");
  await page.locator(`#${LIST[5].id} a`).first().click();
  await expect(page.locator("h1")).toHaveText(LIST[5].projects[0].name);
  await page.getByRole("link", { name: "All tiles" }).click();
  await expect(count).toHaveText("Game 6 of 21");
});

test("steps go down one page, with picture and words swapping sides", async ({ page }) => {
  await page.goto(base + READY[0].url);
  const sides = await page.locator(".step").evaluateAll((all) => all.map((s) =>
    s.querySelector(".pic").getBoundingClientRect().left < s.querySelector(".t").getBoundingClientRect().left ? "left" : "right"));
  expect(sides).toEqual(["left", "right", "left", "right"]);
});

test("the timer starts at the planned time, runs, pauses and says when time is up", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-24T10:00:00") });
  await page.clock.pauseAt(new Date("2026-12-24T10:00:01")); // only the test moves the clock
  const { p, url } = READY[0], minutes = p.plan.ready + p.plan.min.reduce((a, b) => a + b, 0);
  await page.goto(base + url);
  await expect(page.locator("#time")).toHaveText(`${minutes}:00`);
  await page.locator("#tick").click(); await page.clock.runFor(60000);
  await expect(page.locator("#time")).toHaveText(`${minutes - 1}:00`);
  await page.locator("#tick").click(); await page.clock.runFor(60000);
  await expect(page.locator("#time")).toHaveText(`${minutes - 1}:00`);
  await page.locator("#tick").click(); await page.clock.fastForward(minutes * 60000);
  await expect(page.locator("#tell")).toContainText("That's the time!");
});

const PAGES = ["/", ...ALL.map((x) => x.url)], PARTS = 4;
for (let part = 0; part < PARTS; part++) test(`every page fits a 320 px phone and a small sideways one, with big enough buttons (${part + 1} of ${PARTS})`, async ({ page }) => {
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  const sizes = [[320, 640], [568, 320]];
  for (const url of PAGES.filter((_, i) => i % PARTS === part)) {
    await page.goto(base + url);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const bad = await page.evaluate(() => [
        ...(document.documentElement.scrollWidth > innerWidth ? ["sideways scrolling"] : []),
        ...[...document.querySelectorAll("a, button, label")].filter((e) => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map((e) => "small: " + e.textContent.trim()),
        ...[...document.querySelectorAll("h1, .step p, .step h3, .who, .bar li, .tile a, .btn")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => "cut off: " + e.textContent.trim())]);
      expect(bad, `${url} at ${width}`).toEqual([]);
    }
  }
  expect(errors).toEqual([]);
});

test("evening mode works and nothing but the font is asked of anyone else", async ({ page }) => {
  const asked = []; page.on("request", (r) => { if (!r.url().startsWith(base) && !r.url().startsWith("data:")) asked.push(new URL(r.url()).host); });
  await page.goto(base + READY[0].url);
  await page.getByRole("button", { name: "On", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-evening", "");
  await page.goto(base + "/");
  await expect(page.getByRole("button", { name: "On", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(new Set(asked)).toEqual(new Set(["fonts.googleapis.com"]));
});
