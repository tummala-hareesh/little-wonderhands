// Number Pals to 20: the Hard level (teen numbers as a ten bar plus ones), "One more / take one away"
// and "Share fairly". Golden rules R1–R14 (quiz vs free activity), C1, C4, C5, A1, A3, V7.
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, toggleSettings } = require("../helpers");

/** Replace the round with fixed questions. Each q is a question object minus `thing` (a key). */
async function setDeck(page, qs) {
  await page.evaluate((qs) => {
    stopAudio();
    deck = qs.map((q) => {
      const thing = THINGS.find((t) => t.k === (q.thing || "bug"));
      const out = { ...q, thing };
      if (q.type === "more") {
        out.n = q.from + q.dir * (q.by || 1);
        out.bar = Math.max(out.n, q.from) > 10;
        out.choices = q.choices || [...new Set([out.n, q.from, out.n + q.dir])].sort((a, b) => a - b);
      } else if (q.type === "share") {
        out.n = q.friends * q.each;
      } else {
        out.bar = q.n > 10;
        if (q.type === "how") out.choices = q.choices || [q.n - 1, q.n, q.n + 1];
        else out.pool = q.pool || (out.bar ? 1 + Math.min(10, q.n - 10 + 3) : Math.min(10, q.n + 3));
      }
      return out;
    });
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
  }, qs);
}
const spoken = (page) =>
  page.evaluate(() => [
    ...window.__clips.map((p) => clipText(decodeURIComponent(p).split("/").pop().replace(/\.wav$/, ""))),
    ...window.__spoken,
  ]);
const obj = (page, i) => page.locator(`#stage .obj[data-i="${i}"]`);
const choice = (page, v) => page.locator(`#choices .choice[data-value="${v}"]`);
const friend = (page, f) => page.locator(`#plates .friend[data-f="${f}"]`);
const plate = (page, f) => page.locator(`#plates .plate[data-f="${f}"] .obj`);

test.beforeEach(async ({ page }) => {
  await openApp(page, "number-pals", { seed: 5 });
});

/* ---------- Hard: numbers to 20 ---------- */

test("Hard gives numbers up to 20, teens among them", async ({ page }) => {
  await toggleSettings(page);
  await page.locator('.chip[data-group="round"][data-val="10"]').click();
  await page.locator('.chip[data-group="level"][data-val="hard"]').click();
  await expect(page.locator('.chip[data-group="level"][data-val="hard"]')).toHaveAttribute("aria-pressed", "true");
  const ns = await page.evaluate(() => { const out = []; for (let i = 0; i < 200; i++) out.push(makeQuestion().n); return out; });
  expect(Math.max(...ns)).toBe(20);
  expect(ns.some((n) => n > 10 && n < 20)).toBe(true);
});

test("How many 14: a ten bar plus 4 ones; counting goes on from ten", async ({ page }) => {
  await setDeck(page, [{ type: "how", n: 14, thing: "bug", choices: [13, 14, 15] }]);
  const bar = page.locator("#stage .obj.bar");
  await expect(bar).toHaveCount(1);
  await expect(bar.locator(".bead")).toHaveCount(10);
  await expect(bar.locator(".badge")).toHaveText("10");
  await expect(bar).toHaveAttribute("aria-label", "bar of ten bugs, 10");
  await expect(page.locator("#stage .obj:not(.bar)")).toHaveCount(4);
  await bar.click();
  await obj(page, 3).click();
  await obj(page, 1).click();
  await expect(obj(page, 3).locator(".badge")).toHaveText("11");
  await expect(obj(page, 1).locator(".badge")).toHaveText("12");
  await expect.poll(() => spoken(page)).toEqual(["ten", "eleven", "twelve"]);
  await page.locator("#hintBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["ten", "eleven", "twelve", "ten", "eleven", "twelve", "thirteen", "fourteen"]);
  await expect(choice(page, 14)).toHaveClass(/hint/);
  await choice(page, 14).click({ force: true }); // hinted: it pulses
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("14 bugs!");
  await expect(page.locator("#stage .badge")).toHaveText(["10", "11", "12", "13", "14"]);
});

test("How many 20: two wrong numerals lock and count on to twenty", async ({ page }) => {
  await setDeck(page, [{ type: "how", n: 20, thing: "star", choices: [18, 19, 20] }]);
  await expect(page.locator("#stage .obj:not(.bar)")).toHaveCount(10);
  await choice(page, 18).click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 19).click();
  await expect(choice(page, 20)).toHaveClass(/answer/);
  await expect(page.locator("#msg")).toHaveText("Here it is! 20 stars!");
  await expect.poll(async () => (await spoken(page)).slice(-13)).toEqual(
    ["Here it is!", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "stars"]);
});

test("Show me 13: the ten bar goes in the basket as ten, then ones count on", async ({ page }) => {
  await setDeck(page, [{ type: "show", n: 13, thing: "apple" }]);
  await expect(page.locator("#prompt")).toHaveText("Show me 13 apples");
  await page.locator("#hintBtn").click();
  await expect(page.locator("#msg")).toHaveText("Put the bar of ten in the basket!");
  await expect(page.locator("#stage .obj.bar")).toHaveClass(/hint/);
  await obj(page, 1).click({ force: true });
  await page.locator("#stage .obj.bar").click({ force: true });
  await expect(page.locator("#basket .obj.bar")).toHaveCount(1);
  await expect(page.locator("#basket .obj").first()).toHaveClass(/bar/); // the bar sits first, then ones
  await obj(page, 2).click();
  await obj(page, 3).click();
  await expect.poll(async () => (await spoken(page)).slice(-4)).toEqual(["one", "eleven", "twelve", "thirteen"]);
  await page.locator("#checkBtn").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("13 apples!");
});

test("Show me 12: too many asks to count again; taking the bar out counts what is left", async ({ page }) => {
  await setDeck(page, [{ type: "show", n: 12, thing: "car" }]);
  await page.locator("#stage .obj.bar").click();
  for (const i of [1, 2, 3]) await obj(page, i).click();
  await page.locator("#checkBtn").click();
  await expect(page.locator("#msg")).toHaveText("Let's count again!");
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await page.locator("#basket .obj.bar").click();
  await expect(page.locator("#stage .obj.bar")).toBeVisible();
  await expect.poll(async () => (await spoken(page)).slice(-1)).toEqual(["three"]);
});

/* ---------- One more / take one away (a quiz: R1–R6) ---------- */

test("One more: 3 bugs and one more, say it, then 4 is right", async ({ page }) => {
  await setDeck(page, [{ type: "more", from: 3, dir: 1, thing: "bug" }, { type: "more", from: 2, dir: 1 }]);
  await expect(page.locator("#prompt")).toHaveText("3 bugs and one more. How many now?");
  await expect(page.locator("#stage .obj")).toHaveCount(4);
  await expect(page.locator("#stage .obj.new")).toHaveCount(1);
  await expect(page.locator("#stage .obj.new")).toHaveAttribute("aria-label", "bug, one more");
  await expect(page.locator("#choices .choice")).toHaveCount(3);
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["three", "bugs", "and one more!", "How many now?"]);
  await choice(page, 4).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("4 bugs!");
  await expect(page.locator("#stage .badge")).toHaveText(["1", "2", "3", "4"]);
});

test("Take one away: the one that goes is shown faded, can't be tapped, and 4 is left", async ({ page }) => {
  await setDeck(page, [{ type: "more", from: 5, dir: -1, thing: "fish" }]);
  await expect(page.locator("#prompt")).toHaveText("5 fish, take one away. How many now?");
  await expect(page.locator("#stage .obj")).toHaveCount(4);
  await expect(page.locator("#stage .ghost")).toHaveCount(1);
  await expect(page.locator("#stage .ghost")).toHaveAttribute("aria-label", "fish, taken away");
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["five", "fish", "take one away!", "How many now?"]);
  // wrong once: try again and count what is left; wrong twice: lock and reveal (R2, R3)
  await choice(page, 5).click();
  await expect(page.locator("#msg")).toHaveText("Let's count again!");
  await expect(choice(page, 5)).toHaveClass(/tried/);
  await expect.poll(async () => (await spoken(page)).slice(-5)).toEqual(["Let's count again!", "one", "two", "three", "four"]);
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 3).click();
  await expect(choice(page, 4)).toHaveClass(/answer/);
  await expect(page.locator("#msg")).toHaveText("Here it is! 4 fish!");
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 4).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
});

test("One more with teens: 10 and one more is the ten bar and one; 11 take one away leaves the bar", async ({ page }) => {
  await setDeck(page, [{ type: "more", from: 10, dir: 1, thing: "star" }, { type: "more", from: 11, dir: -1, thing: "star" }]);
  await expect(page.locator("#stage .obj.bar")).toHaveCount(1);
  await expect(page.locator("#stage .obj.new")).toHaveCount(1);
  await choice(page, 11).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.locator("#next").click();
  await expect(page.locator("#stage .obj")).toHaveCount(1); // just the bar
  await expect(page.locator("#stage .ghost")).toHaveCount(1);
  await choice(page, 10).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

test("Two and three more or fewer, within 10 (A6.12)", async ({ page }) => {
  await setDeck(page, [{ type: "more", from: 5, dir: 1, by: 3, thing: "car" }, { type: "more", from: 7, dir: -1, by: 2, thing: "apple" }]);
  await expect(page.locator("#prompt")).toHaveText("5 cars and three more. How many now?");
  await expect(page.locator("#stage .obj.new")).toHaveCount(3);
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["five", "cars", "and three more!", "How many now?"]);
  await choice(page, 8).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.locator("#next").click();
  await expect(page.locator("#prompt")).toHaveText("7 apples, take two away. How many now?");
  await expect(page.locator("#stage .obj")).toHaveCount(5);
  await expect(page.locator("#stage .ghost")).toHaveCount(2);
  await choice(page, 5).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

test("One more: a burst of taps counts once (R1)", async ({ page }) => {
  await setDeck(page, [{ type: "more", from: 4, dir: 1, choices: [4, 5, 6] }]);
  // two taps on different numerals in one go (a mash): only the first counts
  await page.evaluate(() => { for (const v of [6, 4]) document.querySelector(`#choices .choice[data-value="${v}"]`).click(); });
  await expect(page.locator("#msg")).toHaveText("Let's count again!");
  await expect(page.locator("#choices .answer")).toHaveCount(0);
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 5).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

/* ---------- Share fairly (a free activity: R7, R8) ---------- */

test("Share fairly: give each friend 3 cookies and it is fair", async ({ page }) => {
  await setDeck(page, [{ type: "share", friends: 2, each: 3, thing: "cookie" }, { type: "share", friends: 3, each: 2 }]);
  await expect(page.locator("#prompt")).toHaveText("Share 6 cookies!");
  await expect(page.locator("#stage .obj")).toHaveCount(6);
  await expect(page.locator("#plates .friend")).toHaveCount(2);
  await expect(friend(page, 0)).toHaveAttribute("aria-label", "Give one to the bear");
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["Share", "six", "cookies", "with two friends"]);
  await page.evaluate(() => { window.__clips.length = 0; });
  for (const f of [0, 1, 0, 1, 0]) await friend(page, f).click();
  await expect(plate(page, 0)).toHaveCount(3);
  await expect(plate(page, 1)).toHaveCount(2);
  await expect(page.locator("#stage .obj:not(.gone)")).toHaveCount(1);
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await friend(page, 1).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("3 cookies each!");
  await expect.poll(async () => (await spoken(page)).slice(-3)).toEqual(["three", "cookies", "each!"]);
  // solved: the plates are locked
  await plate(page, 0).first().click();
  await expect(plate(page, 0)).toHaveCount(3);
});

test("Share fairly: an unfair share asks to make it fair; taking one back fixes it", async ({ page }) => {
  await setDeck(page, [{ type: "share", friends: 2, each: 2, thing: "apple" }]);
  for (const f of [0, 0, 0, 1]) await friend(page, f).click();
  await expect(page.locator("#msg")).toHaveText("Let's make it fair! Each friend gets the same.");
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect.poll(async () => (await spoken(page)).slice(-3)).toEqual(["Let's make it fair! Each friend gets the same.", "three", "one"]);
  await page.locator("#hintBtn").click();
  await expect(page.locator("#msg")).toHaveText("Take one back from the bear!");
  await expect(page.locator('#plates .plate[data-f="0"] .obj.hint')).toHaveCount(1);
  await plate(page, 0).last().click({ force: true });
  await expect(plate(page, 0)).toHaveCount(2);
  await expect(page.locator("#stage .obj:not(.gone)")).toHaveCount(1);
  await page.locator("#hintBtn").click();
  await expect(friend(page, 1)).toHaveClass(/hint/);
  await friend(page, 1).click({ force: true });
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("Share fairly: tapping a thing in the pile says to tap a friend; ▶ leaves it unanswered (R8)", async ({ page }) => {
  await setDeck(page, [{ type: "share", friends: 3, each: 1 }]);
  await obj(page, 0).click();
  await expect(page.locator("#msg")).toHaveText("Tap a friend to give them one!");
  await expect.poll(() => spoken(page)).toEqual(["Tap a friend to give them one!"]);
  await friend(page, 2).click();
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
  await expect(page.locator("#stage .shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#plates .friend")).toHaveCount(3);
  await expect(page.locator("#plates .plate .obj")).toHaveCount(0); // a fresh start
});

/* ---------- settings, audio, layout ---------- */

test("Mix is the default and mixes all nine kinds of question; a round of 5 has 5 different kinds", async ({ page }) => {
  await expect(page.locator('.chip[data-group="mode"][data-val="mix"]')).toContainText("Mix");
  await expect(page.locator('.chip[data-group="mode"][data-val="mix"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('.chip[data-group="mode"][data-val="both"]')).toHaveCount(0);
  const types = await page.evaluate(() => { const s = new Set(); for (let i = 0; i < 200; i++) s.add(makeQuestion().type); return [...s].sort(); });
  expect(types).toEqual(["back", "guess", "how", "make", "more", "quick", "share", "show", "train"]);
  expect(await page.evaluate(() => new Set(deck.map((q) => q.type)).size)).toBe(5);
});

test("Mix: a Share question in a mixed round counts as right when it is fair (R7)", async ({ page }) => {
  await setDeck(page, [{ type: "how", n: 2, choices: [1, 2, 3] }, { type: "share", friends: 2, each: 1 }]);
  await choice(page, 2).click();
  await page.locator("#next").click();
  await friend(page, 0).click();
  await friend(page, 1).click();
  await page.locator("#next").click();
  await expect(page.locator("#stage .win .shield")).toBeVisible();
  await expect(page.locator("#msg")).toHaveText(/^You got 2 of 2!/);
});

test("settings: One more and Share each start a new game of just that kind", async ({ page }) => {
  await toggleSettings(page);
  await page.locator('.chip[data-group="mode"][data-val="more"]').click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "more"))).toBe(true);
  await expect(page.locator("#choices .choice")).toHaveCount(3);
  await page.locator('.chip[data-group="mode"][data-val="share"]').click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "share"))).toBe(true);
  await expect(page.locator("#plates")).toBeVisible();
  await page.locator('.chip[data-group="mode"][data-val="how"]').click();
  await expect(page.locator("#plates")).toBeHidden();
});

test("no missing audio (404) in the new modes, in both voices", async ({ page }) => {
  await setDeck(page, [
    { type: "how", n: 17, choices: [16, 17, 18] }, { type: "more", from: 6, dir: -1 },
    { type: "share", friends: 2, each: 1 }, { type: "show", n: 11 },
  ]);
  await choice(page, 17).click();
  await toggleSettings(page);
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await page.locator("#next").click();
  await choice(page, 6).click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 4).click();
  await page.locator("#next").click();
  await friend(page, 0).click();
  await friend(page, 0).click();
  await plate(page, 0).first().click();
  await friend(page, 1).click();
  await page.locator("#next").click();
  await page.locator("#stage .obj.bar").click();
  await obj(page, 1).click();
  await page.locator("#checkBtn").click();
  await page.waitForTimeout(300);
  const played = await playedClips(page);
  expect(played.some((p) => p.includes("/audio-m/"))).toBe(true);
  expect(played.filter((p) => !clipExists(p))).toEqual([]);
});

for (const [w, h] of [[320, 568], [360, 740], [412, 915], [1280, 720]]) {
  test(`at ${w}×${h} the new questions fit: nothing under the arrows, off screen or under 44 px`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const problems = [];
    for (const q of [
      { type: "how", n: 20 }, { type: "show", n: 19, basket: true }, { type: "more", from: 9, dir: 1 },
      { type: "more", from: 15, dir: -1 }, { type: "share", friends: 2, each: 5, give: [5, 4] },
      { type: "share", friends: 3, each: 3, give: [3, 3, 2] },
    ]) {
      await setDeck(page, [q]);
      await page.evaluate((q) => {
        const st = states[0];
        if (q.basket) st.basket = Array.from({ length: deck[0].pool }, (_, i) => i);
        if (q.give) { let k = 0; st.plates = q.give.map((c) => Array.from({ length: c }, () => k++)); }
        renderQuestion();
      }, q);
      problems.push(...(await page.evaluate(() => {
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const bad = [...document.querySelectorAll("#stage .obj:not(.gone), #basket .obj, #plates button, #choices button, .buttons .btn")]
          .map((e) => [e, e.getBoundingClientRect()])
          .filter(([, r]) => arrows.some((a) => hit(a, r)) || r.bottom > innerHeight || r.right > innerWidth || r.left < 0 || r.width < 44 || r.height < 44)
          .map(([e]) => `${deck[0].type}: ${e.id || e.className} ${e.getAttribute("aria-label")}`);
        if (document.documentElement.scrollWidth > innerWidth) bad.push(`${deck[0].type}: sideways scroll`);
        return bad;
      })));
    }
    expect(problems).toEqual([]);
  });
}
