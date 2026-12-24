// Browser play-through tests for Town Helpers: who can help, where they work on the map, and I help too.
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, swipe, toggleSettings, skipIntro } = require("../helpers");

/** Replace the round with fixed questions. */
async function setDeck(page, qs) {
  await page.evaluate((qs) => {
    stopAudio();
    deck = JSON.parse(JSON.stringify(qs));
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
  }, qs);
}
/** What the game said, in order (clip texts, then device-voice speech). */
const spoken = (page) =>
  page.evaluate(() => [
    ...window.__clips.map((p) => clipText(decodeURIComponent(p).split("/").pop().replace(/\.wav$/, ""))),
    ...window.__spoken,
  ]);
const card = (page, k) => page.locator(`#choices [data-k="${k}"]`);
const stars = (page) => page.locator("#stars");
/** Tap cards one after another, slower than the one-tap window. */
async function tapAll(page, keys) {
  for (const k of keys) { await card(page, k).click(); await page.waitForTimeout(TAP_GAP); }
}

const HELP = { type: "help", helper: "dentist", choices: ["baker", "dentist", "librarian"] };
const PLACE = { type: "place", helper: "librarian", choices: ["farm", "firehall", "library", "bus"] };
const ME = { type: "me", choices: ["toys", "door", "plant", "table"] };

test.beforeEach(async ({ page }) => {
  await openApp(page, "town-helpers", { seed: 5 });
});

test("starts a 5-question round and says the first prompt", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(5);
  await expect(page.locator("h1")).toHaveText("Town Helpers");
  await expect(page.locator("a.home")).toHaveAttribute("href", "../../micro-apps/index.html");
  await expect(page.locator("#back")).toBeDisabled();
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(0);
});

/* ---------- Who can help? (a quiz question: R1-R6) ---------- */

test("help: right on the first tap scores a star, brings the helper into the picture and says how they help", async ({ page }) => {
  await setDeck(page, [HELP]);
  await expect(page.locator("#prompt")).toHaveText("My tooth hurts!");
  await expect(page.locator("#msg")).toHaveText("Who can help?");
  await expect(page.locator("#stage")).toHaveAttribute("aria-label", "My tooth hurts!");
  const before = await page.locator("#stage").innerHTML();
  await card(page, "dentist").click();
  await expect(card(page, "dentist")).toHaveClass(/done/);
  await expect(stars(page)).toHaveText("⭐ 1");
  expect(await page.locator("#stage").innerHTML()).not.toBe(before);
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(["The dentist takes care of our teeth!"]);
});

test("help: a wrong tap says Try again and dims it; right on the second tap still counts", async ({ page }) => {
  await setDeck(page, [HELP]);
  await card(page, "baker").click();
  await expect(card(page, "baker")).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await expect.poll(() => spoken(page)).toEqual(["Try again!"]);
  await page.waitForTimeout(TAP_GAP);
  await card(page, "dentist").click();
  await expect(stars(page)).toHaveText("⭐ 1");
});

test("help: a double tap on a wrong card counts once", async ({ page }) => {
  await setDeck(page, [HELP]);
  await card(page, "librarian").dblclick({ force: true });
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
});

test("help: two wrong taps lock it as missed, show and say who can help; ◀ shows it locked", async ({ page }) => {
  await setDeck(page, [HELP, ME]);
  await card(page, "baker").click();
  await page.waitForTimeout(TAP_GAP);
  await card(page, "librarian").click();
  await expect(card(page, "dentist")).toHaveClass(/answer/);
  await expect(card(page, "dentist")).toHaveAttribute("aria-label", "dentist, the answer");
  await expect(page.locator("#msg")).toHaveText("This is who can help! The dentist takes care of our teeth!");
  await expect.poll(() => spoken(page)).toContain("This is who can help!");
  await page.waitForTimeout(TAP_GAP);
  await card(page, "dentist").click();
  await expect(stars(page)).toHaveText("⭐ 0");
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(card(page, "dentist")).toHaveClass(/answer/);
  await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
  await card(page, "dentist").click();
  await expect(stars(page)).toHaveText("⭐ 0");
});

/* ---------- Where do they work? (a quiz question on the map) ---------- */

test("place: the right place on the map scores, and says what the place is for", async ({ page }) => {
  await setDeck(page, [PLACE]);
  await expect(page.locator("#prompt")).toHaveText("Where does the librarian work?");
  await expect(page.locator("#choices")).toHaveAttribute("aria-label", "Town map");
  await expect(page.locator("#choices .place")).toHaveCount(4);
  await card(page, "library").click();
  await expect(card(page, "library")).toHaveClass(/done/);
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(["We borrow books at the library!"]);
});

test("place: one retry, then the place is shown and said", async ({ page }) => {
  await setDeck(page, [PLACE]);
  await card(page, "farm").click();
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await page.waitForTimeout(TAP_GAP);
  await card(page, "bus").click();
  await expect(card(page, "library")).toHaveClass(/answer/);
  await expect(page.locator("#msg")).toHaveText("Here it is! We borrow books at the library!");
  await expect(stars(page)).toHaveText("⭐ 0");
});

/* ---------- I help too (a free activity: every way is right, R7) ---------- */

for (const way of ME.choices) {
  test(`me: ${way} is a right answer, shown and thanked`, async ({ page }) => {
    await setDeck(page, [ME]);
    await expect(page.locator("#prompt")).toHaveText("How will you help today?");
    await card(page, way).click();
    await expect(stars(page)).toHaveText("⭐ 1");
    await expect(page.locator("#msg")).toHaveText(/ You .*! Thank you for helping!$/);
    await expect.poll(async () => (await spoken(page)).slice(-1)).toEqual(["Thank you for helping!"]);
    await expect(page.locator("#choices button")).toHaveCount(0);
  });
}

test("me: a double tap picks once", async ({ page }) => {
  await setDeck(page, [ME, ME]);
  await page.evaluate(() => { choose(0); choose(1); });
  expect(await page.evaluate(() => [states[0].way, index, solvedCount()])).toEqual(["toys", 0, 1]);
});

/* ---------- help ---------- */

test("Help me lights up the helper, the place, or every way to help, and says it", async ({ page }) => {
  const lit = () => page.locator("#choices .hint").evaluateAll((c) => c.map((x) => x.dataset.k));
  for (const [q, keys, say] of [[HELP, ["dentist"], "the dentist"], [PLACE, ["library"], "We borrow books at the library!"], [ME, ME.choices, "Pick one!"]]) {
    await setDeck(page, [q]);
    await page.locator("#hintBtn").click();
    expect(await lit()).toEqual(keys);
    await expect.poll(() => spoken(page)).toEqual([say]);
  }
});

test("a hint appears by itself after 10 seconds, not before", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await setDeck(page, [HELP]);
  await page.clock.fastForward(5_000);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.fastForward(5_500);
  await expect(card(page, "dentist")).toHaveClass(/hint/);
});

/* ---------- end of a round (R9-R14) ---------- */

test("all right: the victory shield and stars; Play again starts fresh", async ({ page }) => {
  await setDeck(page, [HELP, PLACE, ME]);
  await card(page, "dentist").click();
  await page.locator("#next").click();
  await card(page, "library").click();
  await page.locator("#next").click();
  await card(page, "plant").click();
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Finish");
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^You got 3 of 3! Here is your shield!/);
  await expect(page.locator("#stage .win .shield")).toBeVisible();
  await expect.poll(() => spoken(page)).toContain("You got them all! Here is your shield!");
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("ll.plays")));
  expect(Object.values(log.days)[0]["town-helpers"]).toEqual({ rounds: 1, stars: 3 });
  await page.locator("#next").click();
  expect(await page.evaluate(() => [index, deck.length])).toEqual([0, 5]);
  await expect(stars(page)).toHaveText("⭐ 0");
});

test("▶ leaves a question unanswered: no shield, and Practise again replays just the skipped ones", async ({ page }) => {
  await setDeck(page, [HELP, PLACE]);
  await card(page, "dentist").click();
  await page.locator("#next").click();
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await expect(page.locator("#stage .shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(1);
  expect(await page.evaluate(() => deck[0].type)).toBe("place");
  await card(page, "library").click();
  await page.locator("#next").click();
  await expect(page.locator("#stage .win .shield")).toBeVisible();
});

/* ---------- keyboard, touch, settings ---------- */

test("keyboard: digits pick, arrows move, Enter picks, Esc closes settings", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [HELP, PLACE]);
  await page.keyboard.press("2");
  await expect(stars(page)).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => index)).toBe(1);
  await page.keyboard.press("Control+3");
  await page.keyboard.press("Alt+ArrowLeft");
  expect(await page.evaluate(() => index)).toBe(1);
  await expect(stars(page)).toHaveText("⭐ 1");
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("ArrowDown");
  await expect(card(page, "farm")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(card(page, "bus")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(stars(page)).toHaveText("⭐ 2");
  await page.keyboard.press("ArrowLeft");
  expect(await page.evaluate(() => index)).toBe(0);
  await toggleSettings(page);
  await expect(page.locator("#setup")).toHaveClass(/open/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
});

test("swipe left goes to the next question, swipe right goes back", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await swipe(page, -150);
  expect(await page.evaluate(() => index)).toBe(1);
  await swipe(page, 150);
  expect(await page.evaluate(() => index)).toBe(0);
});

test("settings: the game and the round size each start a new game", async ({ page }) => {
  const chip = (g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
  await toggleSettings(page);
  await chip("round", 10).click();
  await expect(page.locator("#progress .dot")).toHaveCount(10);
  for (const m of ["help", "place", "me"]) {
    await chip("mode", m).click();
    expect(await page.evaluate(() => [index, deck.every((q) => q.type === mode)])).toEqual([0, true]);
    await expect(chip("mode", m)).toHaveAttribute("aria-pressed", "true");
  }
  await page.locator("h1").click();
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
});

test("no missing audio (404) during play in either voice", async ({ page }) => {
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await setDeck(page, [HELP, PLACE, ME]);
  await tapAll(page, ["baker", "librarian"]);
  await toggleSettings(page);
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await page.locator("#next").click();
  await page.locator("#hintBtn").click();
  await card(page, "library").click({ force: true });
  await page.locator("#next").click();
  await card(page, "plant").click();
  await page.waitForTimeout(100);
  await page.locator("#next").click();
  await page.waitForTimeout(300);
  const played = await playedClips(page);
  expect(await page.evaluate(() => CLIPS_RECORDED)).toBe(true);
  expect(played.some((p) => p.includes("/audio-m/"))).toBe(true);
  expect(played.some((p) => p.includes("/audio/"))).toBe(true);
  expect(played.filter((p) => !clipExists(p))).toEqual([]);
  expect(bad).toEqual([]);
});

test("a clip that fails to play falls back to the device voice", async ({ page }) => {
  await openApp(page, "town-helpers", { seed: 5, failClips: true });
  await setDeck(page, [ME]);
  await card(page, "door").click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toHaveLength(3);
  expect(await page.evaluate(() => window.__spoken.slice(1))).toEqual(["You held the door open!", "Thank you for helping!"]);
});

test("every control a child can reach has a name, and the messages are live", async ({ page }) => {
  for (const q of [HELP, PLACE, ME]) {
    await setDeck(page, [q]);
    const unnamed = await page.evaluate(() => [...document.querySelectorAll("button, a")]
      .filter((e) => e.offsetParent !== null && !(e.getAttribute("aria-label") || e.textContent.trim()))
      .map((e) => e.outerHTML.slice(0, 60)));
    expect(unnamed).toEqual([]);
  }
  for (const id of ["prompt", "msg"]) await expect(page.locator(`#${id}`)).toHaveAttribute("aria-live", "polite");
});

// The ◀ ▶ arrows are fixed on screen; nothing a child taps may sit under them, even on small phones.
for (const [w, h] of [[320, 568], [568, 320], [360, 740], [412, 915], [1280, 720], [740, 360], [667, 375], [844, 390]]) {
  test(`at ${w}×${h} everything fits: no sideways scroll, nothing under ◀ ▶, targets at least 44 px`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const problems = [];
    const check = async (tag) => problems.push(...(await page.evaluate((tag) => {
      const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
      const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth) out.push(`${tag}: sideways scroll`);
      const header = document.querySelector("header").getBoundingClientRect().bottom;
      for (const e of document.querySelectorAll("#choices button, .buttons .btn, #stage > *, #prompt, #msg, #progress")) {
        const r = e.getBoundingClientRect();
        if (arrows.some((a) => hit(a, r)) || r.bottom > innerHeight || r.right > innerWidth || r.left < 0 || r.top < header - 6
          || (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44))) out.push(`${tag}: ${e.id || e.className.baseVal || e.className || e.tagName} ${e.getAttribute("aria-label") || ""}`);
      }
      const parts = [...document.querySelectorAll("#prompt, #stage > *, #msg, #choices, .buttons")].filter((e) => e.getBoundingClientRect().height && (e.id !== "msg" || e.textContent));
      const over = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => { if (over(a.getBoundingClientRect(), b.getBoundingClientRect())) out.push(`${tag}: ${a.id || a.tagName} over ${b.id || b.tagName}`); }));
      const main = document.querySelector("main");
      if (main.scrollHeight > main.clientHeight + 1) out.push(`${tag}: taller than the screen`);
      return out;
    }, tag)));
    const long = { type: "help", helper: "custodian", choices: ["custodian", "vet", "baker"] };
    const pool = { type: "place", helper: "lifeguard", choices: ["library", "bus", "community", "clinic"] };
    const cat = { type: "help", helper: "firefighter", choices: ["firefighter", "baker", "custodian"] }, fall = { type: "help", helper: "paramedic", choices: ["baker", "paramedic", "librarian"] };
    for (const q of [HELP, long, cat, fall, PLACE, pool, ME]) {
      await setDeck(page, [q]);
      await check(q.helper || q.type);
      await page.evaluate(() => {
        PRAISE.fill("Wow, you're a star!");
        if (deck[0].type === "me") states[0].way = "recycle";
        celebrate();
      });
      await check(`${q.helper || q.type} right`);
      if (q.type === "me") continue;
      await setDeck(page, [q]);
      await page.evaluate(() => lockMissed());
      await check(`${q.helper} missed`);
    }
    expect(problems).toEqual([]);
  });
}
