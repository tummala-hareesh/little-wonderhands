// The grown-ups page (grownups/index.html, 2026-12-22): every game with its four steps, search and filters kept in the
// address, the Ontario Kindergarten links, the play log and evening colours. Reached from the hub's 2 s hold.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { test, expect } = require("@playwright/test");
const { prepare, ROOT } = require("../helpers");
const { COLOR, FAVICON } = require("../brand/logo");
const contrast = require("./contrast");

const URL_ = "/practise-it-together/index.html";
const html = fs.readFileSync(path.join(ROOT, "practise-it-together", "index.html"), "utf8");
const extras = fs.readFileSync(path.join(ROOT, "apps", "shape-friends", "extras", "index.html"), "utf8");
const box = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "hub", "catalogue.js"), "utf8"), box);
const GAMES = box.CATALOGUE;
const chip = (page, group, id) => page.locator(`#filters .chip[data-group="${group}"][data-id="${id}"]`);
const shown = (page) => page.locator("#games .game").evaluateAll((els) => els.map((e) => e.dataset.id));
/** Without the buddy, whether or not hub/buddy.js exists yet. */
const noBuddy = (page) => page.route("**/hub/buddy.js", (r) => r.fulfill({ status: 404, body: "" }));

async function open(page, q = "") {
  await prepare(page);
  await noBuddy(page);
  await page.goto(URL_ + q);
}

test("the shared blocks are the same as on the extras pages; logo and favicon are exact copies", () => {
  const block = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); return i < 0 || j < 0 ? a : s.slice(i, j); };
  for (const [a, b] of [["/* ---------- design tokens", "/* ---------- end design tokens"], ["/* ---------- evening mode", "/* ---------- end evening mode"],
    ["/* ---------- grown-ups look", "/* ---------- end grown-ups look"], ["/* ---------- the four steps", "/* ---------- end the four steps"]]) {
    expect(block(html, a, b), a).toBe(block(extras, a, b));
    expect(block(html, a, b).length, a).toBeGreaterThan(200);
  }
  expect(html).toContain(COLOR);
  expect(extras).toContain(COLOR);
  expect(html).toContain(`<link rel="icon" href="${FAVICON}">`);
  expect(html.match(/https?:\/\/[^"' ]+/g).filter((u) => !/fonts\.(googleapis|gstatic)\.com|w3\.org/.test(u)), "no links out").toEqual([]);
});

test("the path in order, and every game with its four steps; missing ones say coming", async ({ page }) => {
  await open(page);
  await expect(page.locator("#path b")).toHaveText(["Play", "Print", "Do it together", "Build it real"]);
  expect(await shown(page)).toEqual(GAMES.map((g) => g.id));
  for (const g of GAMES) {
    const card = page.locator(`.game[data-id="${g.id}"]`);
    await expect(card.locator("h3")).toHaveText(g.name);
    const links = await card.locator(".four a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    const want = [`../${g.href}`];
    if (g.extras) for (const [id, list] of [["print", g.prints], ["do", g.activities], ["build", g.crafts]]) if (list.length) want.push(id === "build" ? `../build-it-for-real/index.html#${g.id}` : `../${g.extras}?step=${id}`);
    expect(links, g.id).toEqual(want);
    await expect(card.locator(".coming"), g.id).toHaveCount(!g.extras ? 1 : 4 - want.length);
    if (!g.extras) await expect(card.locator(".coming")).toHaveText(/Print, Do it together and Build it real: coming/);
  }
});

test("a step link opens that step", async ({ page }) => {
  await open(page);
  await page.locator('.game[data-id="number-pals"] a[href$="#number-pals"]').click();
  await expect(page).toHaveURL(/\/build-it-for-real\/index\.html#number-pals$/);
  await expect(page.locator(".tile.on")).toHaveAttribute("id", "number-pals");
  await page.goBack();
  await page.locator('.game[data-id="number-pals"] a[href$="?step=do"]').click();
  await expect(page.locator("#activities .card").first()).toBeVisible();
});

test("search looks in names, search words, prints and ideas", async ({ page }) => {
  await open(page);
  for (const [q, id] of [["circle", "shape-friends"], ["SNOW", "cloud-makers"], ["birds eye", "shape-friends"], ["race to 10", "number-pals"], ["money", "coin-buddies"]]) {
    await page.locator("#q").fill(q);
    expect(await shown(page), q).toContain(id);
    expect((await shown(page)).length, q).toBeLessThan(GAMES.length);
  }
  await page.locator("#q").fill("zzz");
  expect(await shown(page)).toEqual([]);
  await expect(page.locator("#count")).toContainText("Nothing fits");
  await page.locator("#clear").click();
  expect((await shown(page)).length).toBe(GAMES.length);
  await expect(page.locator("#clear")).toBeHidden();
});

test("every filter's number is what it shows, and what you have is matched by one idea", async ({ page }) => {
  await open(page);
  for (const b of await page.locator("#filters .chip").all()) {
    const n = Number(await b.locator("i").textContent());
    expect(n, await b.textContent()).toBeGreaterThan(0);
    await b.click();
    await expect(b).toHaveAttribute("aria-pressed", "true");
    expect((await shown(page)).length, await b.textContent()).toBe(n);
    await b.click();
    await expect(b).toHaveAttribute("aria-pressed", "false");
  }
  // Two at once: the ideas listed must be free AND need no print.
  await chip(page, "have", "free").click();
  await chip(page, "have", "no-printer").click();
  const want = GAMES.filter((g) => g.activities.some((a) => a.cost === "free" && !a.from));
  expect(await shown(page)).toEqual(want.map((g) => g.id));
  const ideas = want.flatMap((g) => g.activities.filter((a) => a.cost === "free" && !a.from).map((a) => a.name));
  expect(await page.locator(".fits b").allTextContents()).toEqual(ideas);
  await page.locator(".fits a").first().click();
  await expect(page.locator(".sheet h1")).toHaveText(ideas[0]);
});

test("5 minutes means the whole idea takes 5 minutes", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => ["5 min", "10 min", "5–10 min", "3–5 min", "5 min + 3 h", "any walk", "15 min, 4 times"].map((time) => HAVE[0].fits({ time })));
  expect(r).toEqual([true, false, false, true, false, false, false]);
});

test("one topic and one age at a time; the choice is kept in the address and on Back", async ({ page }) => {
  await open(page);
  await chip(page, "topic", "math").click();
  await chip(page, "topic", "nature").click();
  await expect(chip(page, "topic", "math")).toHaveAttribute("aria-pressed", "false");
  await chip(page, "age", "3").click();
  await chip(page, "have", "no-printer").click();
  await chip(page, "have", "free").click();
  await page.locator('#strands [data-strand="B"]').click();
  await expect(page).toHaveURL(/\?topic=nature&age=3&have=no-printer,free&strand=B$/);
  const list = await shown(page);
  await page.reload();
  expect(await shown(page)).toEqual(list);
  await expect(chip(page, "age", "3")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('#strands [data-strand="B"]')).toHaveAttribute("aria-pressed", "true");
  await page.goto(`${URL_}?q=snow&topic=nope&age=99&strand=Z`);   // nonsense is ignored
  await expect(page.locator("#q")).toHaveValue("snow");
  expect(await shown(page)).toContain("cloud-makers");
});

test("filters work by keyboard and keep the focus", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await open(page);
  await page.locator("#q").focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("#filters .chip").first()).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.locator("#filters .chip").first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#filters .chip").first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#filters .chip").first()).toHaveAttribute("aria-pressed", "false");
});

test("Ontario Kindergarten: every code has plain words, each strand lists its games, and we never say covers", async ({ page }) => {
  await open(page);
  const { names, topics } = await page.evaluate(() => ({ names: EXPECTATIONS, topics: CATALOGUE.map((g) => [g.id, topicsOf(g).length]) }));
  const checklist = fs.readFileSync(path.join(ROOT, "docs", "ontario-kindergarten-checklist.md"), "utf8");
  const codes = [...checklist.matchAll(/^\| ([A-D]\d+(?:\.\d+)?) \|/gm)].map((m) => m[1]);
  expect(Object.keys(names).sort()).toEqual([...codes].sort());
  for (const [id, n] of topics) expect(n, `${id} has a topic`).toBeGreaterThan(0);
  for (const s of ["A", "B", "C", "D"]) {
    await page.locator(`#strands [data-strand="${s}"]`).click();
    const want = GAMES.filter((g) => g.k.some((k) => k[0] === s));
    expect(await page.locator("#strandGames a").count(), s).toBe(want.length);
    if (!want.length) await expect(page.locator("#strandGames")).toContainText("No game");
    for (const g of want) for (const k of g.k.filter((x) => x[0] === s)) await expect(page.locator("#strandGames")).toContainText(names[k]);
  }
  await expect(page.locator("#ontarioTitle")).toHaveText("Linked to Ontario Kindergarten (2026)");
  // "covers more" is Measure Mates comparing areas, not a claim about the curriculum.
  expect(await page.locator("body").innerText()).not.toMatch(/\bcovers?\b(?! more\b)/i);
});

test("Ask: shown with the buddy, gone without it, gone if it breaks", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page);
  await expect(page.locator("#ask")).toBeHidden();
  expect(errors).toEqual([]);
  await page.unroute("**/hub/buddy.js");
  const buddy = (body) => page.route("**/hub/buddy.js", (r) => r.fulfill({ contentType: "text/javascript", body }));
  await buddy('const Buddy = { mountAsk(el, o) { el.textContent = "hello from " + o.base; } };');
  await page.reload();
  await expect(page.locator("#ask")).toHaveText("hello from ../");
  await page.unroute("**/hub/buddy.js");
  await buddy('const Buddy = { mountAsk() { throw new Error("no"); } };');
  await page.reload();
  await expect(page.locator("#ask")).toBeHidden();
  await expect(page.locator("#games .game").first()).toBeVisible();
});

/** Seed ll.plays with { daysAgo: { app: [rounds, stars] } } relative to today, before the page opens. */
const seed = (page, spec) => page.addInitScript((spec) => {
  if (sessionStorage.seeded) return;
  sessionStorage.seeded = "1";
  const days = {};
  for (const [ago, apps] of Object.entries(spec)) {
    const d = new Date(); d.setDate(d.getDate() - Number(ago));
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    days[k] = Object.fromEntries(Object.entries(apps).map(([id, [rounds, stars]]) => [id, { rounds, stars }]));
  }
  localStorage.setItem("ll.plays", JSON.stringify({ v: 1, days }));
}, spec);

test("play log: this week's rounds, days and stars; older days are ignored", async ({ page }) => {
  await seed(page, { 0: { "shape-friends": [2, 9], "number-pals": [1, 1] }, 3: { "shape-friends": [3, 12] }, 6: { "shape-friends": [1, 4] },
    7: { "shape-friends": [5, 20], "word-pictures": [2, 8] } });
  await open(page);
  await expect(page.locator("#plays li")).toHaveText(["🔺 Shape Friends · 6 rounds · 3 days · 25 stars", "🐞 Number Pals · 1 round · 1 day · 1 star"]);
});

test("play log: clearing needs two presses within 3 seconds", async ({ page }) => {
  await page.clock.install();
  await seed(page, { 0: { "shape-friends": [1, 3] } });
  await open(page);
  const clear = page.locator("#clearPlays"), saved = () => page.evaluate(() => localStorage.getItem("ll.plays"));
  await clear.click();
  await expect(clear).toHaveText("Tap again to clear");
  await page.clock.fastForward(3_100);
  await expect(clear).toHaveText("Clear play log");
  expect(await saved()).not.toBeNull();
  await clear.click();
  await clear.click();
  expect(await saved()).toBeNull();
  await expect(page.locator("#plays")).toHaveText(/No rounds finished this week/);
  await expect(clear).toBeHidden();
});

test("a corrupt log or blocked storage never breaks the page", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await prepare(page);
  await noBuddy(page);
  await page.goto(URL_);
  await page.evaluate(() => localStorage.setItem("ll.plays", "{"));
  await page.reload();
  await expect(page.locator("#plays")).toHaveText(/No rounds finished/);
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } });
  });
  await page.reload();
  await expect(page.locator("#games .game")).toHaveCount(GAMES.length);
  await expect(page.locator("#plays")).toHaveText(/No rounds finished/);
  expect(errors).toEqual([]);
});

test("from disk (file://): filters, address and links work", async ({ page }) => {
  await prepare(page);
  await page.goto("file://" + path.join(ROOT, "practise-it-together", "index.html"));
  await chip(page, "topic", "coding").click();
  expect(await shown(page)).toEqual(GAMES.filter((g) => g.k.some((k) => k.startsWith("B11."))).map((g) => g.id));
  await expect(page).toHaveURL(/\?topic=coding$/);
  await page.locator(".game a").first().click();
  await expect(page.locator("h1")).toBeVisible();
});

test("phone: no sideways scroll, 44 px targets, 16 px text, a game in sight early", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a phone layout check");
  await open(page, "?have=free");
  for (const w of [320, 390]) {
    await page.setViewportSize({ width: w, height: 844 });
    const r = await page.evaluate(() => {
      const seen = [...document.querySelectorAll("body *")].filter((e) => e.getClientRects().length);
      return {
        wide: document.documentElement.scrollWidth - innerWidth,
        targets: seen.filter((e) => e.matches("a, button, input")).filter((e) => { const b = e.getBoundingClientRect(); return b.height < 44 || b.width < 44; }).map((e) => e.outerHTML.slice(0, 80)),
        text: seen.filter((e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()))
          .filter((e) => parseFloat(getComputedStyle(e).fontSize) < (e.closest("small, i, .note, .four") ? 14 : 16)).map((e) => e.textContent.trim()),
        spill: seen.filter((e) => e.matches(".four a, .four .coming, .chip, .btn, .jump a") && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
      };
    });
    expect(r, `${w} px`).toEqual({ wide: 0, targets: [], text: [], spill: [] });
  }
});

for (const evening of ["off", "on"]) {
  test(`AA contrast everywhere, open cards and sheets too (evening ${evening})`, async ({ page }) => {
    await prepare(page);
    await noBuddy(page);
    await page.addInitScript((m) => { try { localStorage.setItem("ll.evening", m); } catch (e) {} }, evening);
    for (const q of ["", "?have=no-printer&topic=nature&strand=B", "?q=zzz"]) {
      await page.goto(URL_ + q);
      expect(await contrast(page), q).toEqual([]);
    }
    for (const q of ["?page=1", "?page=2", "?page=3", "?print=box-truck", "?print=all"]) {
      await page.goto("/apps/shape-friends/extras/index.html" + q);
      await page.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
      expect(await contrast(page), `extras ${q}`).toEqual([]);
    }
  });
}

test("easy to get around: the jump bar stays in reach and lands on each part, and the Ontario list waits to be asked", async ({ page }) => {
  await open(page);
  await expect(page.locator("#strandGames li")).toHaveCount(0);
  for (const id of ["ontario", "find", "device"]) {
    await page.locator(`.jump a[href="#${id}"]`).click();
    const { bar, top, title } = await page.evaluate((x) => ({
      bar: document.querySelector(".jump").getBoundingClientRect(), top: innerHeight,
      title: document.querySelector(`#${x} h2`).getBoundingClientRect(),
    }), id);
    expect(bar.top, "the bar is on screen").toBeGreaterThanOrEqual(-1);
    expect(title.top, `${id} is below the bar`).toBeGreaterThanOrEqual(bar.bottom - 1);
    expect(title.bottom, `${id} is on screen`).toBeLessThan(top);
  }
  await page.locator('#strands [data-strand="A"]').click();
  expect(await page.locator("#strandGames li").count()).toBeGreaterThan(0);
  await page.locator('#strands [data-strand="A"]').click();
  await expect(page.locator("#strandGames li")).toHaveCount(0);
});
