// Print and do it offline (owner 2026-12-22): every "Do it together" and "Build it together" card prints as one clean page
// (extras/index.html?print=<slug>), and ?print=all is the whole pack with a checklist in front.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { test, expect } = require("@playwright/test");
const { prepare, ROOT } = require("../helpers");
const { MONO } = require("../brand/logo");
const { slug } = require("../../tools/catalogue");

const box = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "hub", "catalogue.js"), "utf8"), box);
const GAMES = box.CATALOGUE.filter((g) => g.extras);
const pdfPages = (buf) => (buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
const WIDE = '* { font-family: "DejaVu Sans", Verdana, sans-serif !important; }';
/** Sheets whose words run off the page, or whose drawing space is squeezed away. */
const spills = (page) => page.evaluate(() => [...document.querySelectorAll(".sheet")].filter((s) => {
  const end = s.getBoundingClientRect().bottom, room = s.querySelector(".noticed");
  return s.scrollHeight > s.clientHeight || s.scrollWidth > s.clientWidth || s.querySelector(".foot").getBoundingClientRect().bottom > end + 1 ||
    room.scrollHeight > room.clientHeight || room.offsetHeight < 150;
}).map((s) => s.dataset.slug || "cover"));

for (const g of GAMES) {
  test.describe(`${g.name} cards`, () => {
    const url = `/${g.extras}`;
    const cards = [...g.activities, ...g.crafts];

    test("every card has Print this card, with its print or the project's own page next to it", async ({ page }) => {
      await prepare(page);
      await page.goto(url);
      const pages = await page.evaluate(() => PAGES.length);
      const seen = [];
      for (let n = 1; n <= pages; n++) {
        await page.goto(`${url}?page=${n}`);
        for (const c of await page.locator(".card").all()) {
          const name = await c.locator("summary b").textContent();
          const item = cards.find((x) => x.name === name);
          seen.push(item.slug);
          await expect(c.locator("a.print-card")).toBeVisible();   // without opening the card
          await expect(c.locator("a.print-card")).toContainText("Print this card");
          await expect(c.locator("a.print-card")).toHaveAttribute("href", `index.html?print=${item.slug}`);
          const project = g.crafts.includes(item);
          await expect(c.locator("a.project")).toHaveCount(project ? 1 : 0);
          if (project) await expect(c.locator("a.project")).toHaveAttribute("href", `../../../build-it-for-real/${g.id}/${item.slug}/index.html`);
          const from = !project && g.prints.find((p) => p.name === item.from);   // a project's page links to its print
          await expect(c.locator("a.uses")).toHaveCount(from ? 1 : 0);
          if (from) await expect(c.locator("a.uses")).toHaveAttribute("href", from.href);
        }
      }
      expect(seen).toEqual(cards.map((c) => c.slug));
    });

    test("each card is one complete page on Letter and on A4", async ({ page, isMobile }) => {
      test.skip(isMobile, "PDF output doesn't depend on the device; run once");
      await prepare(page);
      for (const c of cards) {
        await page.goto(`${url}?print=${c.slug}`);
        await expect(page.locator(".sheet")).toHaveCount(1);
        await expect(page.locator(".sheet h1")).toHaveText(c.name);
        const { item, idea } = await page.evaluate((n) => {
          const idea = ACTIVITIES.find((a) => a.name === n);
          return { item: idea || CRAFTS.find((x) => x.name === n), idea: !!idea };
        }, c.name);
        await expect(page.locator(".sheet .ticks li")).toHaveText(item.need);
        await expect(page.locator(".sheet .nums li")).toHaveText(item.steps);
        await expect(page.locator(".sheet .say li")).toHaveCount(3);
        const words = await page.locator(".sheet").innerText();
        expect(words).toContain("What we noticed");
        expect(words).toMatch(/grown-up writes/);
        expect(words).toContain("Ages");
        if (item.from) expect(words).toContain(item.from);
        if (idea) {
          const facts = await page.locator(".sheet .facts").textContent();
          expect(facts).toContain(item.time);
          expect(words).toContain(item.older);
          expect(facts).toMatch({ free: /free/, $: /under \$5/, $$: /under \$10/, $$$: /under \$20/ }[item.cost]);
          for (const s of item.src) expect(words).toContain(`Source: ${s.t}`);
        }
        expect(await spills(page), c.slug).toEqual([]);
        for (const format of ["Letter", "A4"]) expect(pdfPages(await page.pdf({ format })), `${c.slug} on ${format}`).toBe(1);
      }
    });

    test("cards still fit when the device's own font is wide, on screen and on paper", async ({ page }) => {
      await prepare(page);
      await page.goto(`${url}?print=all`);
      expect(await spills(page), "as the page opens").toEqual([]);
      await page.addStyleTag({ content: WIDE });
      await page.evaluate(() => dispatchEvent(new Event("resize")));
      expect(await spills(page)).toEqual([]);
      expect(pdfPages(await page.pdf({ format: "Letter" }))).toBe(cards.length + 1);
    });

    test("the whole pack: a checklist in order, then one page per card", async ({ page, isMobile }) => {
      test.skip(isMobile, "PDF output doesn't depend on the device; run once");
      await prepare(page);
      await page.goto(url);
      await expect(page.locator("#pack")).toContainText(`${cards.length} cards`);
      await page.locator("#pack").click();
      await expect(page.locator(".sheet")).toHaveCount(cards.length + 1);
      await expect(page.locator(".sheet.cover .order h2")).toHaveText(["1. Play", "2. Print", "3. Do it together", "4. Build it together"]);
      const cover = await page.locator(".sheet.cover").innerText();
      const shown = await page.evaluate(() => SHOWN.map((p) => p.name));
      let at = 0;
      for (const n of [...shown, ...cards.map((c) => c.name)]) { at = cover.indexOf(n, at); expect(at, n).toBeGreaterThan(-1); }
      expect(await page.locator(".sheet:not(.cover) h1").allTextContents()).toEqual(cards.map((c) => c.name));
      expect(await spills(page)).toEqual([]);
      for (const format of ["Letter", "A4"]) expect(pdfPages(await page.pdf({ format })), format).toBe(cards.length + 1);
    });
  });
}

const SF = "/apps/shape-friends/extras/index.html";
const config = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "hub", "extras-config.js"), "utf8"), config);
/** How many prints the owner shows for Shape Friends (hub/extras-config.js). */
const SHOWS = config.EXTRAS_PRINTS["shape-friends"].length;

test("Print prints; Back returns to the page with that card; the buttons stay off the paper", async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  await page.goto(`${SF}?print=box-truck`);
  await page.locator("#printNow").click();
  expect(await page.evaluate(() => window.__printed)).toBe(1);
  expect(await page.title()).toContain("Box truck");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".tools")).toBeHidden();
  await page.emulateMedia({ media: null });
  await page.locator(".tools a").click();
  await expect(page.locator('.card[data-slug="box-truck"]')).toBeVisible();
  await page.goto(`${SF}?print=all`);
  await expect(page.locator(".also a")).toHaveCount(SHOWS);   // every print the owner shows
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".also")).toBeHidden();
});

test("on paper it is black on white, even in evening mode, with the one-colour logo", async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => { try { localStorage.setItem("ll.evening", "on"); } catch (e) {} });
  await page.goto(`${SF}?print=mystery-shape-bag`);
  await page.emulateMedia({ media: "print" });
  const look = await page.evaluate(() => ({
    filter: getComputedStyle(document.documentElement).filter,
    paper: getComputedStyle(document.querySelector(".sheet")).backgroundColor,
    inks: [...new Set([...document.querySelectorAll(".sheet *")].map((e) => getComputedStyle(e).color))],
  }));
  expect(look).toEqual({ filter: "none", paper: "rgb(255, 255, 255)", inks: ["rgb(17, 17, 17)"] });
  expect(fs.readFileSync(path.join(ROOT, SF), "utf8")).toContain(`const LOGO = '${MONO}';`);
});

test("an unknown card shows the normal page", async ({ page }) => {
  await prepare(page);
  for (const q of ["?print=nothing-like-this", "?print="]) {
    await page.goto(SF + q);
    await expect(page.locator(".sheet")).toHaveCount(0);
    await expect(page.locator("#prints a"), q).toHaveCount(Math.min(SHOWS, 6));   // the first page holds up to 6
  }
});

test("the page's slug() is the one in tools/catalogue.js, and no two cards of a game share one", () => {
  const line = fs.readFileSync(path.join(ROOT, "tools", "catalogue.js"), "utf8").match(/^const slug = .*$/m)[0];
  expect(slug("Bird’s-eye builder!")).toBe("birds-eye-builder");
  for (const g of GAMES) {
    expect(fs.readFileSync(path.join(ROOT, g.extras), "utf8"), g.id).toContain(line);
    const all = [...g.activities, ...g.crafts].map((c) => c.slug);
    expect(new Set(all).size, g.id).toBe(all.length);
    expect(all, "all is the whole pack").not.toContain("all");
  }
});

test("print buttons work from disk (file://)", async ({ page }) => {
  await prepare(page);
  await page.goto("file://" + path.join(ROOT, SF) + "?step=do");
  await page.locator(".print-card").first().click();
  await expect(page.locator(".sheet h1")).toHaveText("Mystery shape bag");
  await page.locator(".tools a").click();
  await expect(page.locator("#activities .card")).toHaveCount(3);
});
