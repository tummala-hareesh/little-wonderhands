// The grown-ups landing page (index.html, the "Two hands" design reviewed 2026-12-17): what Little
// Wonderhands is, the three acts (six steps), every topic, builds itemised to a budget, devices and questions.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { prepare, openHub, isCleanAmazonLink, ROOT } = require("../helpers");

const URL_PATH = "/index.html";
// Reference sources this grown-ups page may cite (owner decision 2026-12-17). Nothing else leaves the site.
const REFERENCES = new Set(["www.montessori-canada.ca", "en.wikipedia.org", "www.dcp.edu.gov.on.ca", "caringforkids.cps.ca"]);
const STEPS = ["Watch", "Play", "Explore together", "Paper and pencil", "Design it for real", "Build it for real"];
const SUPPORT = "https://buymeacoffee.com/haritum1989"; // owner decision 2026-12-23: one page only, a plain link; on About since 2026-12-28
const SOON = ["Watch", "Design it for real"];
const NUMBER = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "twenty-one", "twenty-two"];

const hubApps = () => [...fs.readFileSync(path.join(ROOT, "micro-apps", "index.html"), "utf8")
  .matchAll(/\{ id: "([^"]+)", href: "[^"]+", e: "[^"]+", name: "([^"]+)"/g)].map((m) => ({ id: m[1], name: m[2] }));

async function open(page, url = URL_PATH) {
  await prepare(page);
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  await page.goto(url);
  return problems;
}

test("loads cleanly with the logo, the top bar and every section", async ({ page }) => {
  const problems = await open(page);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("A big hand, a small hand, and something to wonder about.");
  await expect(page.locator("header svg").first()).toBeVisible();
  for (const id of ["places", "how", "topics", "levels", "builds", "questions"]) await expect(page.locator(`#${id}`)).toBeVisible();
  await expect(page.locator("header a.play")).toBeVisible();
  await expect(page.locator("header a.play")).toHaveAttribute("href", "micro-apps/index.html");
  expect(problems).toEqual([]);
});

test("the three acts show all six steps, and the unbuilt ones say coming soon", async ({ page }) => {
  await open(page);
  const how = page.locator("#how");
  for (const act of ["Learn", "Connect", "Build"]) await expect(how.locator("h3", { hasText: new RegExp(`^${act}$`) })).toHaveCount(1);
  const steps = how.locator(".step");
  await expect(steps).toHaveCount(6);
  for (const [i, name] of STEPS.entries()) {
    await expect(steps.nth(i).locator("h4")).toContainText(name);
    await expect(steps.nth(i).locator(".soon")).toHaveCount(SOON.includes(name) ? 1 : 0);
  }
});

test("every game in the playroom is a topic, with Play and grown-ups links", async ({ page }) => {
  await open(page);
  const apps = hubApps();
  expect(apps.length).toBeGreaterThan(0);
  await expect(page.locator("#topics h2")).toHaveText(`${NUMBER[apps.length][0].toUpperCase()}${NUMBER[apps.length].slice(1)} topics to start, more on the way`);
  await expect(page.locator("#topics .topic")).toHaveCount(apps.length);
  for (const { id, name } of apps) {
    const card = page.locator("#topics .topic", { has: page.locator("h3", { hasText: name }) });
    await expect(card.locator(`a[href="apps/${id}/index.html"]`)).toHaveText("Play");
    if (fs.existsSync(path.join(ROOT, "apps", id, "extras", "index.html"))) {
      await expect(card.locator(`a[href="apps/${id}/extras/index.html"]`)).toHaveText("Grown-ups page");
    }
  }
});

test("links stay on the site, except clean Amazon links and cited references", async ({ page }) => {
  await open(page);
  const links = await page.locator("a[href]").evaluateAll((as) => as.map((a) => ({ h: a.getAttribute("href"), rel: a.rel })));
  for (const { h, rel } of links) {
    if (h.startsWith("#")) { expect(await page.locator(h).count(), h).toBe(1); continue; }
    if (/^[a-z]+:|^\/\//i.test(h)) {
      const u = new URL(h);
      expect(isCleanAmazonLink(h) || (u.protocol === "https:" && REFERENCES.has(u.hostname)), h).toBe(true);
      expect(rel, h).toContain("noopener");
      expect(rel, h).toContain("noreferrer");
      continue;
    }
    expect(fs.existsSync(path.join(ROOT, h.split("#")[0])), h).toBe(true);
  }
  // Every reference the page cites is listed.
  const cited = links.filter(({ h }) => /^https:/.test(h)).map(({ h }) => new URL(h).hostname);
  for (const host of REFERENCES) expect(cited, host).toContain(host);
});

test("Support the initiative: one plain link, on the About page only, and nothing from that site loads", async ({ page }) => {
  const asked = [];
  page.on("request", (r) => asked.push(r.url()));
  await open(page, "/about/index.html");
  const link = page.locator('a[href*="buymeacoffee"]');
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute("href", SUPPORT);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(page.locator("#support h2")).toHaveText("Support the initiative");
  await expect(page.locator("#support")).toContainText("free either way");
  expect(asked.filter((u) => /buymeacoffee|bmc/i.test(u))).toEqual([]);
  // Never where a child plays, and not on the other pages.
  const others = [...["index.html", "micro-apps/index.html", "practise-it-together/index.html", "build-it-for-real/index.html", "hub/buddy.js", "hub/catalogue.js"],
    ...fs.readdirSync(path.join(ROOT, "apps")).flatMap((d) => [`apps/${d}/index.html`, `apps/${d}/extras/index.html`])];
  for (const f of others.filter((f) => fs.existsSync(path.join(ROOT, f)))) expect(fs.readFileSync(path.join(ROOT, f), "utf8"), f).not.toMatch(/buymeacoffee/i);
});

test("topic buttons show one group, and All brings every topic back; a phone starts with one group", async ({ page, isMobile }) => {
  await open(page);
  const seen = () => page.locator("#topics .topic:visible").count(), all = hubApps().length;
  expect(await seen()).toBe(isMobile ? 3 : all);
  let sum = 0;
  for (const b of await page.locator("#pick button:not([data-area=all])").all()) {
    await b.click();
    await expect(b).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#topics .area:visible")).toHaveCount(1);
    expect(await b.locator("small").innerText()).toBe(String(await seen()));
    sum += await seen();
  }
  expect(sum).toBe(all);
  await page.locator("#pick [data-area=all]").click();
  expect(await seen()).toBe(all);
});

test("what the page promises is there: 8 prints and 3 builds or more for every topic, and three levels", async ({ page }) => {
  await open(page);
  await expect(page.locator("#how")).toContainText("At least eight free pages per topic");
  await expect(page.locator("#how")).toContainText("Three projects per topic");
  await expect(page.locator("#levels li h3")).toHaveText(["Easy", "Medium", "Hard"]);
  for (const { id } of hubApps()) {
    if (new RegExp(`id: "${id}"[^}]*extras: false`).test(fs.readFileSync(path.join(ROOT, "micro-apps/index.html"), "utf8"))) {   // a new game: the page says its prints are still to come
      await expect(page.locator(`#topics .topic:has(a[href="apps/${id}/index.html"])`), id).toContainText("prints and projects are on the way");
      continue;
    }
    const dir = path.join(ROOT, "apps", id, "extras"), html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
    expect(fs.readdirSync(dir).filter((f) => /^print-.*\.html$/.test(f)).length, `${id}: prints`).toBeGreaterThanOrEqual(8);
    const from = html.indexOf("const CRAFTS = ["), crafts = html.slice(from, html.indexOf("\n];", from));
    expect((crafts.match(/^\s+steps: \[/gm) || []).length, `${id}: builds`).toBeGreaterThanOrEqual(3);
  }
});

test("the only money shown is the build budget bands", async ({ page }) => {
  await open(page);
  const text = await page.locator("body").innerText();
  const amounts = [...text.matchAll(/(\S+\s)?[$€£₹]\s?\d+(?:[.,]\d+)?/g)].map((m) => m[0].trim());
  expect(amounts.length).toBeGreaterThan(0);
  for (const a of amounts) expect(a, a).toMatch(/^(under|over|·) \$(5|10|20)$|^\$(5|10|20)$/);
  await expect(page.locator("#builds .cost").first()).toHaveText("$ · under $5");
});

test("the example build asks for nothing a small child could choke on", async ({ page }) => {
  await open(page);
  await expect(page.locator("#builds")).not.toContainText(/bottle.?caps?|buttons?\b|pebbles?|sequins?|\bbeads?\b|marbles?|\bcoins?\b/i);
});

test("Canadian spelling, like the rest of the site (owner 2026-12-17)", async ({ page }) => {
  await open(page);
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/\bcolor|itemiz|favorite|\bcenter\b|\bpractices\b/i);
  expect(text).toMatch(/colour/);
});

// Questions take little room: the 3 most-asked show, the rest open on "See more" (owner 2026-12-17).
test("questions show the top 3, and See more opens the rest, then Show fewer folds them", async ({ page }) => {
  await open(page);
  const q = page.locator("#questions");
  const visible = () => q.locator("details.faq > summary:visible").count();
  expect(await visible()).toBe(3);
  const more = q.locator("details.more > summary");
  const total = await q.locator("details.faq").count();
  await expect(more).toHaveText(`See ${total - 3} more questions`);
  await more.click();
  expect(await visible()).toBe(total);
  await expect(more).toHaveText("Show fewer questions");
  await more.click();
  expect(await visible()).toBe(3);
});

test("Play goes to the playroom, and the playroom's grown-ups corner links back", async ({ page }) => {
  await open(page);
  await page.locator("main a", { hasText: "Open the playroom" }).first().click();
  await page.waitForFunction(() => typeof APPS !== "undefined");
  await openHub(page);
  await expect(page.locator('#panel a[href="../index.html"]')).toHaveCount(1);
});

// The W in its white ball bounces off the walls of the hero's picture area, then settles home within 10–20 s
// (owner 2026-12-17). The clock is faked so the test runs instantly.
test("the logo ball bounces, then settles home within 20 seconds", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" }); // the tests ask for calm motion otherwise
  await page.clock.install();
  await open(page);
  const ball = page.locator(".glow .disc");
  const offset = () => ball.evaluate((d) => { const m = new DOMMatrix(getComputedStyle(d).transform); return Math.hypot(m.m41, m.m42); });
  await expect(page.locator(".glow")).not.toHaveAttribute("data-settled", "");
  const seen = [];
  for (let t = 0; t < 8; t++) { await page.clock.runFor(1000); seen.push(await offset()); }
  expect(Math.max(...seen)).toBeGreaterThan(40); // it really moves
  // It stays inside the hero while it bounces.
  const inside = await page.evaluate(() => {
    const h = document.querySelector(".hero").getBoundingClientRect(), b = document.querySelector(".glow .disc").getBoundingClientRect();
    return b.left >= h.left - 1 && b.right <= h.right + 1 && b.top >= h.top - 1 && b.bottom <= h.bottom + 1;
  });
  expect(inside).toBe(true);
  await page.clock.runFor(12000);
  await expect(page.locator(".glow")).toHaveAttribute("data-settled", "");
  expect(await offset()).toBeLessThan(0.5);
});

test("with reduced motion the logo ball starts at rest", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await open(page);
  await expect(page.locator(".glow")).toHaveAttribute("data-settled", "");
  await page.clock.runFor(1000);
  expect(await page.locator(".glow .disc").evaluate((d) => getComputedStyle(d).transform)).toBe("none");
});

test("fits the phone screen's width, keeps Play in reach, and touch targets are big enough", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a phone layout check");
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  await expect(page.locator("header a.play")).toBeVisible();
  const small = await page.locator("a[href]:visible:not(p a.in), summary, button:visible").evaluateAll((els) =>
    els.map((e) => [e.textContent.trim(), e.getBoundingClientRect().height]).filter(([, h]) => h > 0 && h < 44)); // 0 = folded away
  expect(small).toEqual([]);
  const tiny = await page.locator("p, li, summary, td").evaluateAll((els) =>
    els.filter((e) => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 13).map((e) => e.textContent.trim().slice(0, 40)));
  expect(tiny).toEqual([]);
});

test("works from file:// too", async ({ page }) => {
  const problems = await open(page, "file://" + path.join(ROOT, "index.html"));
  await expect(page.locator("h1")).toBeVisible();
  expect(problems).toEqual([]);
});

test("every page carries the logo as its icon", () => {
  const pages = ["index.html", "micro-apps/index.html", "practise-it-together/index.html", "about/index.html",
    ...fs.readdirSync(path.join(ROOT, "apps")).map((d) => `apps/${d}/index.html`)]
    .filter((f) => fs.existsSync(path.join(ROOT, f)) && !/http-equiv="refresh"/.test(fs.readFileSync(path.join(ROOT, f), "utf8")));
  for (const f of pages) expect(fs.readFileSync(path.join(ROOT, f), "utf8"), f).toMatch(/<link rel="icon" href="data:image\/svg\+xml,/);
});

test("the welcome page leads to every part of the site, and says the right numbers", async ({ page, isMobile }) => {
  await open(page);
  const to = await page.locator("#places a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(to).toEqual(["micro-apps/index.html", "practise-it-together/index.html", "build-it-for-real/index.html", "about/index.html"]);
  if (!isMobile) for (const h of to) await expect(page.locator(`header nav a[href="${h}"]`)).toBeVisible();
  for (const h of to) await expect(page.locator(`footer a[href="${h}"]`)).toHaveCount(1);
  const all = require("../../tools/build-it-for-real").games();
  await expect(page.locator("#places")).toContainText(`${hubApps().length} talking games`);
  await expect(page.locator("#places")).toContainText(`${all.reduce((n, g) => n + g.projects.length, 0)} projects`);
});
