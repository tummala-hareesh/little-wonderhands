// Browser play-through tests for Coin Buddies (golden rules R1–R15, C1–C9, A1–A6, V4–V7).
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, swipe, toggleSettings, skipIntro } = require("../helpers");

const current = (page) => page.evaluate(() => (index >= deck.length ? null : { index, ...deck[index], item: deck[index].item && deck[index].item.k }));

/**
 * Replace the round with fixed questions:
 * { type: "name", answer: "dime", choices: [...] } · { type: "more", choices: [...] } · { type: "shop", item, price, tray, max }
 */
async function setDeck(page, qs) {
  await page.evaluate((qs) => {
    stopAudio();
    const val = (k) => COINS.find((c) => c.k === k).v;
    deck = qs.map((q) => {
      if (q.type === "name") return { type: "name", answer: q.answer, choices: q.choices };
      if (q.type === "more") return { type: "more", choices: q.choices, answer: q.choices.reduce((a, b) => (val(a) > val(b) ? a : b)) };
      return { type: "shop", item: ITEMS.find((t) => t.k === (q.item || "apple")), price: q.price,
        tray: q.tray || (q.price >= 100 ? ["loonie", "toonie"] : ["nickel", "dime", "quarter"]), max: q.max || (q.price >= 100 ? 1000 : 25) };
    });
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
  }, qs);
}

/** What the game said, in order: the text of every clip played, then any device-voice speech. */
const spoken = (page) =>
  page.evaluate(() => [
    ...window.__clips.map((p) => clipText(decodeURIComponent(p).split("/").pop().replace(/\.wav$/, ""))),
    ...window.__spoken,
  ]);
const choice = (page, k) => page.locator(`#choices .choice[data-k="${k}"]`);
const tray = (page, k) => page.locator(`#choices .tray[data-k="${k}"]`);
const till = (page) => page.locator("#till .coin");
const stars = (page) => page.locator("#stars");

test.beforeEach(async ({ page }) => {
  await openApp(page, "coin-buddies", { seed: 5 });
});

test("starts a 5-question round and says the first prompt", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(5);
  await expect(page.locator("#back")).toBeDisabled();
  await expect(page.locator("a.home")).toHaveAttribute("href", "../../micro-apps/index.html");
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(0);
});

test("Name it: the right coin scores a star and says what it is worth", async ({ page }) => {
  await setDeck(page, [{ type: "name", answer: "dime", choices: ["nickel", "dime", "quarter"] }, { type: "name", answer: "loonie", choices: ["loonie", "toonie", "dime"] }]);
  await expect(page.locator("#prompt")).toHaveText("Find the dime!");
  await expect(choice(page, "dime")).toHaveAttribute("aria-label", "dime");
  await choice(page, "dime").click();
  await expect(choice(page, "dime")).toHaveClass(/done/);
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toContainText("A dime is worth 10¢.");
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(["A dime is worth ten cents."]);
  await expect(page.locator("#progress .dot.on")).toHaveCount(1);
});

test("Name it: a wrong coin says its worth and Try again, then right on the retry still counts", async ({ page }) => {
  await setDeck(page, [{ type: "name", answer: "quarter", choices: ["nickel", "quarter", "toonie"] }]);
  await choice(page, "nickel").click();
  await expect(choice(page, "nickel")).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("A nickel is worth 5¢. Try again!");
  await expect.poll(() => spoken(page)).toEqual(["A nickel is worth five cents.", "Try again!"]);
  await expect(stars(page)).toHaveText("⭐ 0");
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "quarter").click();
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("body")).not.toContainText(/wrong|fail/i);
});

test("Name it: a second wrong coin locks the question and shows and says the answer", async ({ page }) => {
  await setDeck(page, [{ type: "name", answer: "toonie", choices: ["loonie", "toonie", "dime"] }, { type: "name", answer: "dime", choices: ["dime", "nickel", "quarter"] }]);
  await choice(page, "loonie").click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "dime").click();
  await expect(choice(page, "toonie")).toHaveClass(/answer/);
  await expect(choice(page, "toonie")).toHaveAttribute("aria-label", "toonie, the answer");
  await expect(page.locator("#msg")).toHaveText("This one is the toonie!");
  await expect.poll(() => spoken(page)).toEqual(expect.arrayContaining(["This one is the", "toonie", "A toonie is worth two dollars."]));
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "toonie").click(); // locked: no star
  await expect(stars(page)).toHaveText("⭐ 0");
  await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
  // ◀ after moving on shows the locked result, and it can't be answered again (R5)
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(choice(page, "toonie")).toHaveClass(/answer/);
  await choice(page, "toonie").click();
  await expect(stars(page)).toHaveText("⭐ 0");
});

test("a double tap or mashing on a wrong coin counts once", async ({ page }) => {
  await setDeck(page, [{ type: "name", answer: "dime", choices: ["nickel", "dime", "quarter"] }]);
  // all in one go, so a busy machine can't space the taps out past the one-tap window
  await page.evaluate(() => {
    const b = (k) => document.querySelector(`#choices .choice[data-k="${k}"]`);
    b("nickel").click(); b("nickel").click(); b("quarter").click(); b("dime").click();
  });
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
});

test("Which is worth more? (Easy): two coins, the dime beats the bigger nickel", async ({ page }) => {
  await setDeck(page, [{ type: "more", choices: ["nickel", "dime"] }]);
  await expect(page.locator("#prompt")).toHaveText("Which coin is worth more?");
  await expect(page.locator("#choices .choice")).toHaveCount(2);
  // the drawing keeps the real sizes: the nickel is drawn bigger than the dime
  const [n, d] = await Promise.all(["nickel", "dime"].map((k) => choice(page, k).locator("svg").boundingBox()));
  expect(n.width).toBeGreaterThan(d.width);
  await choice(page, "nickel").click();
  await expect(page.locator("#msg")).toHaveText("A nickel is worth 5¢. Try again!");
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "dime").click();
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toContainText("A dime is worth 10¢.");
});

test("Which is worth the most? (Big): three coins; two wrong taps lock it", async ({ page }) => {
  await setDeck(page, [{ type: "more", choices: ["quarter", "toonie", "loonie"] }]);
  await expect(page.locator("#prompt")).toHaveText("Which coin is worth the most?");
  await choice(page, "quarter").click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "loonie").click();
  await expect(choice(page, "toonie")).toHaveClass(/answer/);
  await expect(page.locator("#msg")).toHaveText("This one is worth the most!");
  await expect.poll(() => spoken(page)).toContain("This one is worth the most!");
});

test("Shop: tapping coins pays into the till, saying the total; tapping the till takes one back", async ({ page }) => {
  await setDeck(page, [{ type: "shop", item: "apple", price: 300, tray: ["loonie", "toonie"] }]);
  await expect(page.locator("#prompt")).toHaveText("The apple costs $3");
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["The apple costs", "three dollars", "Tap the coins to pay!"]);
  await page.evaluate(() => { window.__clips.length = 0; });
  await tray(page, "toonie").click();
  await tray(page, "loonie").click();
  await expect(till(page)).toHaveCount(2);
  await expect(page.locator("#msg")).toHaveText("You have $3");
  await till(page).first().click(); // the toonie back out
  await expect(till(page)).toHaveCount(1);
  await expect(page.locator("#msg")).toHaveText("You have $1");
  await expect.poll(() => spoken(page)).toEqual(["two dollars", "three dollars", "one dollar"]);
});

test("Shop: too little or too much asks again kindly; the right amount scores a star and locks the till", async ({ page }) => {
  await setDeck(page, [{ type: "shop", item: "sticker", price: 15 }]);
  await expect(page.locator("#prompt")).toHaveText("The sticker costs 15¢");
  await tray(page, "dime").click();
  await page.locator("#checkBtn").click(); // 10¢
  await expect(page.locator("#msg")).toHaveText("We need a bit more!");
  await expect(stars(page)).toHaveText("⭐ 0");
  await tray(page, "dime").click();
  await page.locator("#checkBtn").click(); // 20¢
  await expect(page.locator("#msg")).toHaveText("That's a bit too much!");
  await expect.poll(() => spoken(page)).toContain("That's a bit too much!");
  await till(page).last().click();
  await tray(page, "nickel").click();
  await page.locator("#checkBtn").click(); // 15¢
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("You paid 15¢!");
  await expect(page.locator("#checkBtn")).toHaveClass(/done/);
  await tray(page, "nickel").click();
  await expect(till(page)).toHaveCount(2);
  expect(await page.evaluate(() => states[0].lost)).toBe(false); // a free activity never locks as missed (R7)
});

test("Shop: the till never goes past the top amount", async ({ page }) => {
  await setDeck(page, [{ type: "shop", item: "kite", price: 25 }]);
  await tray(page, "quarter").click();
  await tray(page, "nickel").click();
  await expect(till(page)).toHaveCount(1);
  await expect(page.locator("#msg")).toHaveText("That's a bit too much!");
});

test("Help me glows the right coin; in the shop it points at the next step", async ({ page }) => {
  await setDeck(page, [{ type: "name", answer: "quarter", choices: ["nickel", "quarter", "dime"] }, { type: "shop", item: "ball", price: 200, tray: ["loonie"] }]);
  await page.locator("#hintBtn").click();
  await expect(page.locator("#choices .hint")).toHaveCount(1);
  await expect(choice(page, "quarter")).toHaveClass(/hint/);
  await page.locator("#next").click();
  await page.locator("#hintBtn").click();
  await expect(tray(page, "loonie")).toHaveClass(/hint/);
  await tray(page, "loonie").click({ force: true });
  await tray(page, "loonie").click({ force: true });
  await page.locator("#hintBtn").click();
  await expect(page.locator("#checkBtn")).toHaveClass(/hint/);
});

test("a hint appears by itself after 10 seconds", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.fastForward(10_500);
  await expect(page.locator(".hint")).toHaveCount(1);
});

test("all right: the victory shield, and Play again starts fresh", async ({ page }) => {
  await setDeck(page, [{ type: "name", answer: "dime", choices: ["nickel", "dime", "quarter"] }, { type: "more", choices: ["loonie", "quarter"] }, { type: "shop", item: "apple", price: 100, tray: ["loonie"] }]);
  await choice(page, "dime").click();
  await page.locator("#next").click();
  await choice(page, "loonie").click();
  await page.locator("#next").click();
  await tray(page, "loonie").click();
  await page.locator("#checkBtn").click();
  await expect(stars(page)).toHaveText("⭐ 3");
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^You got 3 of 3! Here is your shield!/);
  await expect(page.locator("#stage .win .shield")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("🏆");
  await expect.poll(() => spoken(page)).toContain("You got them all! Here is your shield!");
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Play again");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("ll.plays")).days)).toBeTruthy();
  await page.locator("#next").click();
  expect((await current(page)).index).toBe(0);
  await expect(stars(page)).toHaveText("⭐ 0");
});

test("missed and skipped: Good job, no shield; Practise again replays just those", async ({ page }) => {
  await setDeck(page, [{ type: "name", answer: "dime", choices: ["nickel", "dime", "quarter"] }, { type: "more", choices: ["loonie", "toonie"] }, { type: "shop", item: "apple", price: 100, tray: ["loonie"] }]);
  await choice(page, "nickel").click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "quarter").click(); // locked as missed
  await page.locator("#next").click();
  await choice(page, "toonie").click(); // right
  await page.locator("#next").click();
  await page.locator("#next").click(); // the shop is skipped: unanswered (R6, R8)
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 3\. Let's practise again!/);
  await expect(page.locator("#stage .shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(2);
  expect(await page.evaluate(() => deck.map((q) => q.type))).toEqual(["name", "shop"]);
  await choice(page, "dime").click();
  await page.locator("#next").click();
  await tray(page, "loonie").click();
  await page.locator("#checkBtn").click();
  await page.locator("#next").click();
  await expect(page.locator("#stage .win .shield")).toBeVisible();
});

test("skipping everything gets Let's practise, no shield and no round logged", async ({ page }) => {
  await setDeck(page, [{ type: "name", answer: "dime", choices: ["nickel", "dime", "quarter"] }]);
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
  await expect(page.locator("#stage .shield")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("ll.plays"))).toBeNull();
});

test("keyboard: digits pick a coin, arrows move between questions, Up/Down move focus", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [{ type: "name", answer: "quarter", choices: ["nickel", "quarter", "dime"] }, { type: "shop", item: "apple", price: 100, tray: ["loonie"] }]);
  await page.keyboard.press("2");
  await expect(stars(page)).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  expect((await current(page)).index).toBe(1);
  await page.keyboard.press("ArrowDown");
  await expect(tray(page, "loonie")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(till(page)).toHaveCount(1);
  await page.keyboard.press("ArrowLeft");
  expect((await current(page)).index).toBe(0);
  await page.keyboard.press("Control+ArrowRight");
  await page.keyboard.press("Alt+ArrowRight");
  expect((await current(page)).index).toBe(0);
});

test("swipe left goes to the next question, swipe right goes back", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await swipe(page, -150);
  expect((await current(page)).index).toBe(1);
  await swipe(page, 150);
  expect((await current(page)).index).toBe(0);
});

test("settings: game, level and round size each start a new game; Esc closes them", async ({ page }) => {
  const chip = (g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
  await toggleSettings(page);
  await chip("round", 10).click();
  await expect(page.locator("#progress .dot")).toHaveCount(10);
  await expect(chip("round", 10)).toHaveAttribute("aria-pressed", "true");
  await chip("mode", "more").click();
  await chip("level", "medium").click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "more" && q.choices.length === 3))).toBe(true);
  await chip("mode", "shop").click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "shop"))).toBe(true);
  await expect(page.locator("#checkBtn")).toBeVisible();
  await chip("mode", "name").click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "name"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
});

test("no missing audio (404) during play in either voice", async ({ page }) => {
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await setDeck(page, [{ type: "name", answer: "dime", choices: ["nickel", "dime", "quarter"] }, { type: "shop", item: "teddy", price: 1000 }, { type: "more", choices: ["quarter", "loonie", "nickel"] }]);
  await choice(page, "nickel").click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "dime").click();
  await toggleSettings(page);
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await page.locator("#next").click();
  for (let i = 0; i < 5; i++) await tray(page, "toonie").click();
  await page.locator("#checkBtn").click();
  await page.locator("#next").click();
  await choice(page, "nickel").click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "quarter").click();
  await page.locator("#next").click();
  await page.waitForTimeout(300);
  const played = await playedClips(page);
  if (await page.evaluate(() => CLIPS_RECORDED)) {
    expect(played.some((p) => p.includes("/audio-m/"))).toBe(true);
    expect(played.filter((p) => !clipExists(p))).toEqual([]);
  } else expect(played).toEqual([]);
  expect(bad).toEqual([]);
});

test("with recorded clips, the built-in voices play the right files from audio/ and audio-m/", async ({ page }) => {
  await page.evaluate(() => { CLIPS_RECORDED = true; });
  await setDeck(page, [{ type: "shop", item: "apple", price: 400, tray: ["loonie"] }]);
  await page.locator("#sayBtn").click();
  await expect.poll(() => playedClips(page)).toEqual(["cost-apple", "d-4", "tap-to-pay"].map((n) => `/apps/coin-buddies/audio/${n}.wav`));
  await toggleSettings(page);
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await expect.poll(() => playedClips(page)).toContain("/apps/coin-buddies/audio-m/tap-to-pay.wav");
  await page.evaluate(() => { window.__clips.length = 0; });
  await tray(page, "loonie").click();
  await expect.poll(() => playedClips(page)).toEqual(["/apps/coin-buddies/audio-m/d-1.wav"]);
});

test("a clip that fails to play falls back to the device voice", async ({ page }) => {
  await openApp(page, "coin-buddies", { seed: 5, failClips: true });
  await page.evaluate(() => { CLIPS_RECORDED = true; });
  await setDeck(page, [{ type: "shop", item: "apple", price: 200, tray: ["loonie"] }]);
  await tray(page, "loonie").click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["one dollar"]);
});

test("pages a child reaches have no links out", async ({ page }) => {
  const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(hrefs).toEqual(["../../micro-apps/index.html"]);
});

// The ◀ ▶ arrows are fixed on screen; nothing a child taps may sit under them, even on small phones.
for (const [w, h] of [[320, 568], [360, 740], [412, 915], [1280, 720], [740, 360]]) {
  test(`at ${w}×${h} everything fits: no sideways scroll, 44 px targets, nothing under the arrows`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const problems = [];
    for (const q of [{ type: "name", answer: "dime", choices: ["toonie", "dime", "loonie"] }, { type: "more", choices: ["toonie", "quarter", "loonie"] },
      { type: "shop", item: "teddy", price: 1000, tray: ["loonie", "toonie"], fill: Array(10).fill("loonie") },
      { type: "shop", item: "sticker", price: 25, fill: Array(5).fill("nickel") }]) {
      await setDeck(page, [q]);
      if (q.fill) await page.evaluate((f) => { states[0].till = f; renderQuestion(); }, q.fill);
      problems.push(...(await page.evaluate(() => {
        const out = [];
        if (document.documentElement.scrollWidth > innerWidth) out.push(`${deck[0].type}: sideways scroll`);
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        return out.concat([...document.querySelectorAll("#till .coin, #choices button, .buttons .btn, #prompt")]
          .map((e) => [e, e.getBoundingClientRect()])
          .filter(([e, r]) => arrows.some((a) => hit(a, r)) || r.bottom > innerHeight || r.right > innerWidth || (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44)))
          .map(([e]) => `${deck[0].type}: ${e.id || e.className} ${e.getAttribute("aria-label")}`));
      })));
    }
    expect(problems).toEqual([]);
  });
}
