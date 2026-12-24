// Browser play-through tests for Healthy Heroes: put a routine in order, fill the plate, pick the right gear.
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
const card = (page, k) => page.locator(`#choices .card[data-k="${k}"]`);
const stars = (page) => page.locator("#stars");
/** Tap cards one after another, slower than the one-tap window. */
async function tapAll(page, keys) {
  for (const k of keys) { await card(page, k).click(); await page.waitForTimeout(TAP_GAP); }
}

const HANDS = { type: "ready", routine: "hands", cards: ["dry", "wet", "scrub", "rinse", "soap"] };
const TEETH = { type: "ready", routine: "teeth", cards: ["spit", "paste", "tidy", "brush"] };
const BED = { type: "ready", routine: "bed", cards: ["sleep", "story", "pyjamas", "teeth"] };
const PLATE = { type: "plate", tray: ["mango", "rice", "lentils", "broccoli", "water", "roti", "tofu", "carrots"] };
const GEAR = { type: "gear", play: "bike", choices: ["life", "bike", "seat"] };

test.beforeEach(async ({ page }) => {
  await openApp(page, "healthy-heroes", { seed: 5 });
});

test("starts a 5-question round and says the first prompt", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(5);
  await expect(page.locator("h1")).toHaveText("Healthy Heroes");
  await expect(page.locator("a.home")).toHaveAttribute("href", "../../micro-apps/index.html");
  await expect(page.locator("#back")).toBeDisabled();
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(0);
});

/* ---------- Get ready (a free activity: R7, R8) ---------- */

test("ready: the next step goes in its place and is said; finishing counts as right", async ({ page }) => {
  await setDeck(page, [TEETH, GEAR]);
  await expect(page.locator("#prompt")).toHaveText("Brush your teeth!");
  await expect(page.locator("#msg")).toHaveText("What comes first?");
  await expect(page.locator("#steps .step")).toHaveCount(4);
  await card(page, "paste").click();
  await expect(page.locator("#steps .step.on")).toHaveCount(1);
  await expect(card(page, "paste")).toHaveCount(0);
  await expect(page.locator("#msg")).toHaveText("What comes next?");
  await expect.poll(() => spoken(page)).toEqual(["Put a little toothpaste on the brush.", "What comes next?"]);
  await page.waitForTimeout(TAP_GAP);
  await tapAll(page, ["brush", "spit", "tidy"]);
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toHaveText(/Your teeth are clean!$/);
  await expect(page.locator("#steps .step.on")).toHaveCount(4);
  await expect(page.locator("#progress .dot.on")).toHaveCount(1);
});

test("ready: a step that comes later wobbles and says so, and never locks", async ({ page }) => {
  await setDeck(page, [TEETH]);
  for (let i = 0; i < 3; i++) {
    await card(page, "spit").click();
    await page.waitForTimeout(TAP_GAP);
  }
  await expect(card(page, "spit")).toHaveClass(/wobble/);
  await expect(page.locator("#msg")).toHaveText("That comes later. What do we do now?");
  expect((await spoken(page)).slice(0, 2)).toEqual(["Spit it out.", "That comes later. What do we do now?"]);
  expect(await page.evaluate(() => [states[0].lost, states[0].done.length])).toEqual([false, 0]);
  await tapAll(page, ["paste", "brush", "spit", "tidy"]);
  await expect(stars(page)).toHaveText("⭐ 1");
});

test("ready: a burst of taps places one step, not two", async ({ page }) => {
  await setDeck(page, [HANDS]);
  await page.evaluate(() => { for (const k of ["wet", "soap", "scrub"]) choose([...document.querySelectorAll("#choices .card")].findIndex((c) => c.dataset.k === k)); });
  expect(await page.evaluate(() => states[0].done)).toEqual(["wet"]);
});

test("bedtime: families do it their own way, any order works as long as sleep comes last", async ({ page }) => {
  await setDeck(page, [BED]);
  await card(page, "sleep").click();
  await expect(page.locator("#msg")).toHaveText("That comes later. What do we do now?");
  await page.waitForTimeout(TAP_GAP);
  await tapAll(page, ["story", "teeth", "pyjamas", "sleep"]);
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toHaveText(/Good night! Sleep tight!$/);
  const shown = await page.locator("#steps .step").evaluateAll((s) => s.map((x) => x.getAttribute("aria-label")));
  expect(shown[0]).toBe("Read a story."); // the child's own order stays on screen
});

/* ---------- the 20-second scrub ---------- */

test("scrub: a ring fills for 20 seconds with a line every 5, then the hands are ready to rinse", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await setDeck(page, [HANDS]);
  await page.evaluate(() => { states[0].done = ["wet", "soap"]; renderQuestion(); });
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000)); // only runFor moves time, however slow the machine
  await card(page, "scrub").click();
  await expect(page.locator("#ring")).toBeVisible();
  await expect(page.locator("#msg")).toHaveText("Scrub, scrub, scrub! Fronts and backs!");
  await expect(page.locator("#choices button")).toHaveCount(1);
  await page.clock.runFor(5_100);
  await expect(page.locator("#msg")).toHaveText("Now in between your fingers!");
  await page.clock.runFor(14_000);
  await expect(page.locator("#ring")).toBeVisible();
  await page.clock.runFor(1_500);
  await expect(page.locator("#ring")).toHaveCount(0);
  await expect(page.locator("#steps .step.on")).toHaveCount(3);
  await expect(page.locator("#msg")).toHaveText("What comes next?");
});

test("scrub: the child can finish early with Done, or leave with ▶, and nothing keeps running", async ({ page }) => {
  await setDeck(page, [HANDS, GEAR]);
  await page.evaluate(() => { states[0].done = ["wet", "soap"]; renderQuestion(); });
  await card(page, "scrub").click();
  await page.waitForTimeout(TAP_GAP);
  await page.locator(".skip").click();
  await expect(page.locator("#ring")).toHaveCount(0);
  await expect(page.locator("#choices .card")).toHaveCount(2);
  expect(await page.evaluate(() => scrub)).toBeNull();
  await page.waitForTimeout(TAP_GAP);
  await tapAll(page, ["rinse", "dry"]);
  await expect(stars(page)).toHaveText("⭐ 1");
  // leaving in the middle
  await setDeck(page, [HANDS, GEAR]);
  await page.evaluate(() => { states[0].done = ["wet", "soap"]; renderQuestion(); });
  await card(page, "scrub").click();
  await page.locator("#next").click();
  expect(await page.evaluate(() => [scrub, index])).toEqual([null, 1]);
  await page.locator("#back").click();
  await expect(page.locator("#choices .card")).toHaveCount(2); // straight on to rinse and dry
});

/* ---------- Fill the plate (a free activity: no wrong pick) ---------- */

test("plate: a food goes to its own part and says so; a full plate counts as right", async ({ page }) => {
  await setDeck(page, [PLATE, GEAR]);
  await expect(page.locator("#prompt")).toHaveText("Fill the plate!");
  await expect(page.locator("#stage .empty")).toHaveCount(5);
  await card(page, "lentils").click();
  await expect(page.locator('#stage .food[data-food="lentils"]')).toHaveCount(1);
  await expect(card(page, "lentils")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#stage")).toHaveAttribute("aria-label", /Protein foods: lentils\. Whole grain foods: empty/);
  await expect.poll(() => spoken(page)).toEqual(["lentils", "Protein foods go in one small part."]);
  await page.waitForTimeout(TAP_GAP);
  await tapAll(page, ["mango", "roti", "water", "carrots"]);
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#stage .empty")).toHaveCount(0);
  await expect(page.locator("#msg")).toHaveText(/Your plate is ready! Half is vegetables and fruits\.$/);
  await expect(page.locator("#choices .card")).toHaveCount(0);
});

test("plate: tap again to take a food off; another food for a full part takes its place; never Try again", async ({ page }) => {
  await setDeck(page, [PLATE]);
  await tapAll(page, ["rice", "rice"]);
  await expect(page.locator("#stage .food")).toHaveCount(0);
  await tapAll(page, ["rice", "roti", "mango", "broccoli", "carrots"]);
  expect(await page.evaluate(() => states[0].plate)).toEqual({ veg: ["broccoli", "carrots"], grain: ["roti"], protein: [], water: [] });
  expect(await spoken(page)).not.toContain("Try again!");
  expect(await page.evaluate(() => [states[0].lost, states[0].tries])).toEqual([false, 0]);
});

test("plate: a double tap puts a food on once and leaves it there", async ({ page }) => {
  await setDeck(page, [PLATE]);
  await card(page, "tofu").dblclick();
  expect(await page.evaluate(() => states[0].plate.protein)).toEqual(["tofu"]);
});

/* ---------- Gear up (a quiz question: R1-R6) ---------- */

test("gear: right on the first tap scores a star, puts the gear on and says why", async ({ page }) => {
  await setDeck(page, [GEAR]);
  await expect(page.locator("#prompt")).toHaveText("Let's ride a bike!");
  await expect(page.locator("#msg")).toHaveText("What do you need?");
  const before = await page.locator("#stage").innerHTML();
  await card(page, "bike").click();
  await expect(card(page, "bike")).toHaveClass(/done/);
  await expect(stars(page)).toHaveText("⭐ 1");
  expect(await page.locator("#stage").innerHTML()).not.toBe(before);
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(["A bike helmet helps protect your head."]);
});

test("gear: a wrong tap says Try again and dims it; right on the second tap still counts", async ({ page }) => {
  await setDeck(page, [GEAR]);
  await card(page, "life").click();
  await expect(card(page, "life")).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await expect.poll(() => spoken(page)).toEqual(["Try again!"]);
  await page.waitForTimeout(TAP_GAP);
  await card(page, "bike").click();
  await expect(stars(page)).toHaveText("⭐ 1");
});

test("gear: a double tap on a wrong card counts once", async ({ page }) => {
  await setDeck(page, [GEAR]);
  await card(page, "seat").dblclick({ force: true });
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
});

test("gear: two wrong taps lock it as missed, show and say the answer; ◀ shows it locked", async ({ page }) => {
  await setDeck(page, [GEAR, PLATE]);
  await card(page, "life").click();
  await page.waitForTimeout(TAP_GAP);
  await card(page, "seat").click();
  await expect(card(page, "bike")).toHaveClass(/answer/);
  await expect(card(page, "bike")).toHaveAttribute("aria-label", "a bike helmet, the answer");
  await expect(page.locator("#msg")).toHaveText("Here it is! A bike helmet helps protect your head.");
  await expect.poll(() => spoken(page)).toContain("Here it is!");
  await page.waitForTimeout(TAP_GAP);
  await card(page, "bike").click();
  await expect(stars(page)).toHaveText("⭐ 0");
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(card(page, "bike")).toHaveClass(/answer/);
  await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
  await card(page, "bike").click();
  await expect(stars(page)).toHaveText("⭐ 0");
});

/* ---------- help ---------- */

test("Help me lights up the next step, foods for an empty part, or the right gear, and says it", async ({ page }) => {
  const lit = () => page.locator("#choices .hint").evaluateAll((c) => c.map((x) => x.dataset.k));
  await setDeck(page, [HANDS]);
  await page.locator("#hintBtn").click();
  expect(await lit()).toEqual(["wet"]);
  await expect.poll(() => spoken(page)).toEqual(["Wet your hands."]);
  await setDeck(page, [PLATE]);
  await page.locator("#hintBtn").click();
  expect(await lit()).toEqual(["mango", "broccoli", "carrots"]);
  await expect.poll(() => spoken(page)).toEqual(["Vegetables and fruits go in the big half."]);
  await setDeck(page, [GEAR]);
  await page.locator("#hintBtn").click();
  expect(await lit()).toEqual(["bike"]);
  await expect.poll(() => spoken(page)).toEqual(["a bike helmet"]);
});

test("a hint appears by itself after 10 seconds, not before", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await setDeck(page, [GEAR]);
  await page.clock.fastForward(5_000);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.fastForward(5_500);
  await expect(card(page, "bike")).toHaveClass(/hint/);
});

/* ---------- end of a round (R9-R14) ---------- */

test("all right: the victory shield and stars; Play again starts fresh", async ({ page }) => {
  await setDeck(page, [BED, PLATE, GEAR]);
  await tapAll(page, ["pyjamas", "teeth", "story", "sleep"]);
  await page.locator("#next").click();
  await tapAll(page, ["mango", "broccoli", "tofu", "rice", "water"]);
  await page.locator("#next").click();
  await card(page, "bike").click();
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Finish");
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^You got 3 of 3! Here is your shield!/);
  await expect(page.locator("#stage .win .shield")).toBeVisible();
  await expect.poll(() => spoken(page)).toContain("You got them all! Here is your shield!");
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("ll.plays")));
  expect(Object.values(log.days)[0]["healthy-heroes"]).toEqual({ rounds: 1, stars: 3 });
  await page.locator("#next").click();
  expect(await page.evaluate(() => [index, deck.length])).toEqual([0, 5]);
  await expect(stars(page)).toHaveText("⭐ 0");
});

test("▶ leaves a question unanswered: no shield, and Practise again replays just the skipped ones", async ({ page }) => {
  await setDeck(page, [GEAR, BED]);
  await card(page, "bike").click();
  await page.locator("#next").click();
  await card(page, "story").click(); // started, not finished
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await expect(page.locator("#stage .shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(1);
  expect(await page.evaluate(() => [deck[0].type, states[0].done.length])).toEqual(["ready", 0]);
  await tapAll(page, ["pyjamas", "teeth", "story", "sleep"]);
  await page.locator("#next").click();
  await expect(page.locator("#stage .win .shield")).toBeVisible();
});

/* ---------- keyboard, touch, settings ---------- */

test("keyboard: digits pick a card, arrows move, Enter picks, Esc closes settings", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [TEETH, GEAR]);
  await page.keyboard.press("2");
  expect(await page.evaluate(() => states[0].done)).toEqual(["paste"]);
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => index)).toBe(1);
  await page.keyboard.press("2");
  await expect(stars(page)).toHaveText("⭐ 1");
  await page.keyboard.press("Control+1");
  await page.keyboard.press("Alt+ArrowLeft");
  expect(await page.evaluate(() => index)).toBe(1);
  await page.keyboard.press("ArrowLeft");
  expect(await page.evaluate(() => index)).toBe(0);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#choices button").first()).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(page.locator("#choices button").last()).toBeFocused();
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => states[0].done)).toEqual(["paste", "brush"]);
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
  for (const m of ["ready", "plate", "gear"]) {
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
  await setDeck(page, [HANDS, PLATE, GEAR]);
  await tapAll(page, ["dry", "wet", "soap", "scrub"]);
  await page.locator(".skip").click();
  await toggleSettings(page);
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await tapAll(page, ["rinse", "dry"]);
  await page.locator("#next").click();
  await page.locator("#hintBtn").click();
  await tapAll(page, ["lentils", "roti", "water"]);
  await page.locator("#next").click();
  await tapAll(page, ["life", "seat"]);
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
  await openApp(page, "healthy-heroes", { seed: 5, failClips: true });
  await setDeck(page, [TEETH]);
  await card(page, "paste").click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["Put a little toothpaste on the brush.", "What comes next?"]);
});

test("every control a child can reach has a name, and the messages are live", async ({ page }) => {
  for (const q of [HANDS, PLATE, GEAR]) {
    await setDeck(page, [q]);
    const unnamed = await page.evaluate(() => [...document.querySelectorAll("button, a")]
      .filter((e) => e.offsetParent !== null && !(e.getAttribute("aria-label") || e.textContent.trim()))
      .map((e) => e.outerHTML.slice(0, 60)));
    expect(unnamed).toEqual([]);
  }
  for (const id of ["prompt", "msg"]) await expect(page.locator(`#${id}`)).toHaveAttribute("aria-live", "polite");
});

// The ◀ ▶ arrows are fixed on screen; nothing a child taps may sit under them, even on small phones.
for (const [w, h] of [[320, 568], [568, 320], [360, 740], [412, 915], [1280, 720], [740, 360]]) {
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
    for (const q of [HANDS, PLATE, GEAR, { type: "gear", play: "puddles", choices: ["rain", "sun", "bike"] }, { type: "gear", play: "car", choices: ["seat", "life", "bike"] }]) {
      await setDeck(page, [q]);
      await check(q.play || q.type);
      await page.evaluate(() => {
        const q = deck[0], st = states[0];
        if (q.type === "ready") st.done = q.cards.slice(0, -1);
        else if (q.type === "plate") st.plate = { veg: ["mango", "broccoli"], protein: ["tofu"], grain: ["rice"], water: ["water"] };
        else st.wrong = [1];
        if (q.type === "ready") { st.done = q.cards.slice(); }
        PRAISE.fill("Wow, you're a star!");
        celebrate();
      });
      await check(`${q.play || q.type} done`);
    }
    await setDeck(page, [HANDS]);
    await page.evaluate(() => startScrub());
    await check("scrub");
    expect(problems).toEqual([]);
  });
}
