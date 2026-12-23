// Coin Buddies: Easy | Medium | Hard. Hard pays the same price two ways and counts loonies and toonies.
// Golden rules R1-R8, C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp } = require("../helpers");
const { TAP_GAP, said, clear, remembered, voices, fits } = require("../levels-kit");
const APP = "coin-buddies";

async function ask(page, ...qs) {
  await page.evaluate((qs) => {
    stopAudio();
    deck = qs.map((q) => (q.item ? { ...q, item: ITEMS.find((t) => t.k === q.item) } : q));
    states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0;
  }, qs);
}
const WAYS = { type: "ways", item: "kite", price: 400, tray: ["loonie", "toonie"], max: 1000 };
const PURSE = { type: "purse", coins: ["toonie", "toonie", "loonie"], answer: "500", choices: ["300", "400", "500"] };
const tray = (page, k) => page.locator(`#choices .tray[data-k="${k}"]`);
const amount = (page, d) => page.locator(`#choices .choice[data-k="${d * 100}"]`);
const pay = async (page, ...ks) => { for (const k of ks) await tray(page, k).click(); await page.locator("#checkBtn").click(); };

remembered(APP, { first: "easy", only: ["ways", "purse"], note: "two ways" });
voices(APP, ["another-way", "same-way", "two-ways", "how-much", "count-on", "here-it-is"]);

test("pay two ways: the first way stays in view, the same way again is not a new one, another way gets the star", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, WAYS);
  await pay(page, "toonie", "toonie");
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect(page.locator("#prompt")).toHaveText("Pay $4 another way!");
  await expect(page.locator("#stage .way")).toHaveAttribute("aria-label", "The first way: toonie, toonie");
  await expect(page.locator("#till .coin")).toHaveCount(0);
  await clear(page);
  await pay(page, "toonie", "toonie");
  await expect(page.locator("#msg")).toHaveText("That's the same way! Try other coins.");
  await expect.poll(async () => (await said(page)).at(-1)).toBe("same-way");
  await page.locator("#till .coin").first().click();
  await pay(page, "loonie", "loonie"); // a loonie, a loonie and a toonie: the order doesn't matter
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toContainText("You paid it two ways!");
});

test("pay two ways: Help me always leads to a new way, for every price", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  const stuck = await page.evaluate(() => {
    const out = [];
    for (const shop of SHOPS.hard) for (const price of shop.prices) {
      const q = { type: "ways", item: ITEMS[0], price, tray: shop.tray, max: shop.max };
      // every way to pay, as the first way
      const all = [];
      (function go(till, left, from) { if (!left) all.push(till); else if (till.length < TILL_MAX) q.tray.slice(from).forEach((k, i) => { if (coin(k).v <= left) go([...till, k], left - coin(k).v, from + i); }); })([], price, 0);
      if (all.length < 2) out.push(`${price}: one way only`);
      for (const first of all) {
        const st = { ...freshState(), first };
        for (let n = 0; n <= TILL_MAX && tillTotal(st) < price; n++) { const k = nextCoin(q, st); if (!k) break; st.till.push(k); }
        if (tillTotal(st) !== price || wayKey(st.till) === wayKey(first)) out.push(`${price} after ${first}`);
      }
    }
    return out;
  });
  expect(stuck).toEqual([]);
});

test("count the money: a miss counts on together; the second miss locks and counts to the end", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, PURSE, PURSE);
  await expect(page.locator("#prompt")).toHaveText("How much money is this?");
  await expect(page.locator("#stage .purse")).toHaveAttribute("aria-label", "toonie, toonie, loonie");
  await expect(amount(page, 5)).toHaveAttribute("aria-label", "five dollars");
  await amount(page, 3).dblclick(); // three coins, but not three dollars; a burst counts once
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await expect.poll(() => said(page)).toEqual(["try-again", "count-on", "d-2", "d-4"]);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await amount(page, 4).click();
  await expect(amount(page, 5)).toHaveClass(/answer/);
  await expect(page.locator("#msg")).toHaveText("Here it is! $5!");
  await expect.poll(() => said(page)).toEqual(["here-it-is", "d-2", "d-4", "d-5"]);
  await page.locator("#next").click();
  await amount(page, 5).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("keyboard: Hard's games work without a mouse", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, APP, { seed: 5 });
  await ask(page, PURSE, { ...WAYS, price: 200 });
  await page.keyboard.press("3");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  await tray(page, "toonie").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(tray(page, "loonie")).toBeFocused(); // ready for the second way
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.locator("#checkBtn").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

const put = (q, st = {}) => async (page) => { await ask(page, q); await page.evaluate((st) => { Object.assign(states[0], st); renderQuestion(); }, st); };
const TEN = { ...WAYS, item: "teddy", price: 1000 };
fits(APP, [
  { name: "ways", set: put(WAYS) },
  { name: "ways-second", set: put(TEN, { first: Array(10).fill("loonie"), till: ["toonie", "toonie", "loonie", "loonie", "loonie", "loonie", "loonie"] }) },
  { name: "ways-cents", set: put({ type: "ways", item: "apple", price: 25, tray: ["nickel", "dime", "quarter"], max: 25 }, { first: ["dime", "nickel", "nickel", "nickel"], till: ["quarter"] }) },
  { name: "ways-done", set: put(WAYS, { first: ["toonie", "toonie"], till: ["loonie", "loonie", "toonie"], solved: true }) },
  { name: "purse", set: put({ ...PURSE, coins: ["toonie", "toonie", "toonie", "loonie", "loonie", "loonie"], answer: "900", choices: ["600", "800", "900"] }) },
  { name: "purse-lost", set: put(PURSE, { lost: true, tries: 2 }) },
], { parts: ["header", "#prompt", "#stage > *", "#tillWrap", "#msg", "#choices > *", ".buttons", ".arrow"], targets: "#choices button, #till button" });
