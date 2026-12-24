// "I don't have a printer": things that need no printing, and having the pages printed and delivered.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { prepare, ROOT } = require("../helpers");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

const SHOP = 'var PRINT_DELIVERY = { name: "Test Prints", href: "https://prints.example/?ref=abc", affiliate: true };';
async function ask(page, { shop, q = "I don't have a printer" } = {}) {
  await prepare(page);
  if (shop) await page.route("**/hub/print-delivery.js", (r) => r.fulfill({ contentType: "text/javascript", body: shop }));
  await page.goto("/grownups/index.html");
  await page.locator("#ask input").fill(q);
  await page.keyboard.press("Enter");
}
const out = (page) => page.locator('.bd-answer a[href^="http"]');

test("two categories: no printing needed, then print and get it delivered", async ({ page }) => {
  await ask(page);
  await expect(page.locator(".bd-answer h4")).toHaveText(["1. No printing needed", "2. Print it and get it delivered"]);
  const lists = page.locator(".bd-answer .bd-items");
  await expect(lists).toHaveCount(2);
  const bad = await page.evaluate(() => {
    const names = [...document.querySelectorAll(".bd-answer .bd-items")][0].querySelectorAll("a");
    return [...names].map((a) => a.textContent.replace(/^\S+ /, "")).filter((n) => !CATALOGUE.some((g) => g.activities.some((x) => x.name === n && !x.from) || g.crafts.some((x) => x.name === n && !x.needsPrint)));
  });
  expect(bad, "nothing here uses a printed page").toEqual([]);
  for (const h of await lists.nth(1).locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")))) expect(h).toMatch(/print-[a-z0-9-]+\.html$/);
});

test("a print service: one plain link that says it is an affiliate link", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await ask(page, { shop: SHOP, q: "counting without a printer" });
  await expect(out(page)).toHaveCount(1);
  await expect(out(page)).toHaveText("Order prints from Test Prints");
  await expect(out(page)).toHaveAttribute("rel", "sponsored noopener noreferrer");
  await expect(page.locator(".bd-answer")).toContainText("Affiliate link: we may earn a little if you order.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("no address, or one that isn't https: no link, and the answer still explains how", async ({ page }) => {
  for (const href of ["", "javascript:alert(1)", "http://prints.example"]) {
    await ask(page, { shop: `var PRINT_DELIVERY = { name: "X", href: ${JSON.stringify(href)} };` });
    await expect(page.locator(".bd-answer h4")).toHaveCount(2);
    await expect(page.locator('.bd-answer a[target="_blank"]')).toHaveCount(0);
    await expect(page.locator(".bd-answer")).toContainText("Save as PDF");
    await page.unroute("**/hub/print-delivery.js");
  }
});

test("a child can't reach it, and it is never an Amazon affiliate link", () => {
  for (const f of ["index.html", ...fs.readdirSync(path.join(ROOT, "apps")).map((a) => `apps/${a}/index.html`)]) expect(read(f), f).not.toContain("print-delivery");
  expect(read("hub/print-delivery.js").match(/href: "([^"]*)"/)[1]).not.toMatch(/amazon|amzn/i);
});
