// Browser play-through tests for Sorting Bears: sort into bins, build a picture graph, "Which has more?",
// "Will it happen?".
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, swipe, toggleSettings, skipIntro } = require("../helpers");

/**
 * Replace the round with fixed questions:
 *   { type: "sort", by: "color", bins: ["red", "yellow"], items: ["apple", "banana"] }
 *   { type: "graph", cols: ["apple", "fish"], pile: [0, 1, 0] }        (counts follow from the pile)
 *   { type: "more", ask: "more", cols: ["apple", "fish"], counts: [2, 4] }
 *   { type: "chance", ev: "fish" }
 */
async function setDeck(page, qs) {
  await page.evaluate((qs) => {
    stopAudio();
    const item = (k) => ITEMS.find((t) => t.k === k);
    deck = qs.map((q) => {
      if (q.type === "chance") return q;
      if (q.type === "sort") return { type: "sort", by: q.by, bins: q.bins, items: q.items.map(item) };
      const cols = q.cols.map(item);
      if (q.type === "graph") return { type: "graph", cols, counts: cols.map((_, c) => q.pile.filter((x) => x === c).length), pile: q.pile };
      return { type: "more", ask: q.ask, cols, counts: q.counts };
    });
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
const bin = (page, k) => page.locator(`#choices .bin[data-k="${k}"]`);
const col = (page, i) => page.locator(`#choices .col[data-i="${i}"]`);
const stars = (page) => page.locator("#stars");

const SORT = { type: "sort", by: "color", bins: ["red", "yellow"], items: ["apple", "banana", "lemon"] };
const GRAPH = { type: "graph", cols: ["apple", "fish"], pile: [0, 1, 0] };
const CHANCE = { type: "chance", ev: "fish" };
const MORE = { type: "more", ask: "more", cols: ["apple", "fish"], counts: [2, 4] };

test.beforeEach(async ({ page }) => {
  await openApp(page, "sorting-bears", { seed: 5 });
});

test("starts a 5-question round, mixing all four, and says the first prompt", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(5);
  await expect(page.locator("h1")).toHaveText("Sorting Bears");
  await expect(page.locator("a.home")).toHaveAttribute("href", "../../micro-apps/index.html");
  await expect(page.locator("#back")).toBeDisabled();
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(0);
});

/* ---------- sort into bins (a free activity: R7, R8) ---------- */

test("sort: the right bin takes the thing and says the bin; the next thing comes up", async ({ page }) => {
  await setDeck(page, [SORT, MORE]);
  await expect(page.locator("#prompt")).toHaveText("Sort by colour!");
  await expect(page.locator("#item")).toHaveAttribute("aria-label", "apple");
  await expect(page.locator("#msg")).toHaveText("Where does the apple go?");
  await expect(bin(page, "red")).toHaveAttribute("aria-label", "Red bin, empty");
  await bin(page, "red").click();
  await expect(bin(page, "red").locator(".in")).toHaveCount(1);
  await expect(bin(page, "red")).toHaveAttribute("aria-label", "Red bin, 1 thing");
  await expect(page.locator("#item")).toHaveAttribute("aria-label", "banana");
  await expect(page.locator("#tray .left")).toHaveCount(1);
  await expect.poll(() => spoken(page)).toEqual(["red", "banana"]);
});

test("sort: a wrong bin wobbles and says Try again; it never locks, and finishing counts as right", async ({ page }) => {
  await setDeck(page, [SORT, MORE]);
  await bin(page, "yellow").click();
  await expect(bin(page, "yellow")).toHaveClass(/wobble/);
  await expect(page.locator("#msg")).toHaveText("Try again! Where does the apple go?");
  await expect(bin(page, "yellow").locator(".in")).toHaveCount(0);
  await page.waitForTimeout(TAP_GAP);
  await bin(page, "yellow").click(); // a second wrong try still doesn't lock a free activity
  expect(await page.evaluate(() => states[0].lost)).toBe(false);
  await page.waitForTimeout(TAP_GAP);
  await bin(page, "red").click();
  await page.waitForTimeout(TAP_GAP);
  await bin(page, "yellow").click();
  await page.waitForTimeout(TAP_GAP);
  await bin(page, "yellow").click();
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("All sorted!");
  await expect(page.locator("#progress .dot.on")).toHaveCount(1);
  await expect(bin(page, "yellow").locator(".in")).toHaveCount(2);
  // done: the bins are locked
  await bin(page, "red").click();
  await expect(bin(page, "red").locator(".in")).toHaveCount(1);
});

test("sort: a burst of taps on a bin places one thing, not two", async ({ page }) => {
  await setDeck(page, [{ type: "sort", by: "kind", bins: ["animal", "food"], items: ["frog", "cat", "apple"] }]);
  await expect(page.locator("#prompt")).toHaveText("Sort by what it is!");
  await bin(page, "animal").dblclick();
  await expect(bin(page, "animal").locator(".in")).toHaveCount(1);
  await page.waitForTimeout(TAP_GAP);
  await bin(page, "animal").click();
  await expect(bin(page, "animal").locator(".in")).toHaveCount(2);
});

test("sort: Help me lights up the right bin and says it", async ({ page }) => {
  await setDeck(page, [SORT]);
  await page.locator("#hintBtn").click();
  await expect(bin(page, "red")).toHaveClass(/hint/);
  await expect(page.locator("#choices .hint")).toHaveCount(1);
  await expect.poll(() => spoken(page)).toEqual(["apple", "red"]);
});

/* ---------- build a picture graph (a free activity) ---------- */

test("graph: tapping the right column adds a picture and says its count; finishing says the graph back", async ({ page }) => {
  await setDeck(page, [GRAPH, MORE]);
  await expect(page.locator("#prompt")).toHaveText("Make a picture graph!");
  await expect(page.locator("#item")).toHaveAttribute("aria-label", "apple");
  await expect(col(page, 0)).toHaveAttribute("aria-label", "apples column, 0");
  await col(page, 0).click();
  await expect(col(page, 0).locator(".cell.on")).toHaveCount(1);
  await expect.poll(() => spoken(page)).toEqual(["one"]);
  await page.waitForTimeout(TAP_GAP);
  await col(page, 0).click(); // the fish belongs in the fish column
  await expect(col(page, 0)).toHaveClass(/wobble/);
  await expect(page.locator("#msg")).toHaveText("Try again! Where does the fish go?");
  await expect(col(page, 0).locator(".cell.on")).toHaveCount(1);
  await page.waitForTimeout(TAP_GAP);
  await col(page, 1).click();
  await page.waitForTimeout(TAP_GAP);
  await col(page, 0).click();
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("Your graph is done!");
  await expect(col(page, 0).locator(".count")).toHaveText("2");
  await expect(col(page, 1).locator(".count")).toHaveText("1");
  await expect(col(page, 0)).toHaveAttribute("aria-label", "apples column, 2");
  await expect.poll(async () => (await spoken(page)).slice(-5)).toEqual(["Your graph is done!", "two", "apples", "one", "fish"]);
});

test("graph: every column has MAX_COUNT rows, so taller columns mean more", async ({ page }) => {
  await setDeck(page, [{ type: "graph", cols: ["apple", "fish", "car"], pile: [0, 1, 2] }]);
  const rows = await page.locator("#choices .col").evaluateAll((cs) => cs.map((c) => c.querySelectorAll(".cell").length));
  expect(rows).toEqual([5, 5, 5]);
});

/* ---------- Which has more? (a quiz question: R1-R6) ---------- */

test("more: a full graph is shown and the right column scores a star on the first tap", async ({ page }) => {
  await setDeck(page, [MORE, MORE]);
  await expect(page.locator("#prompt")).toHaveText("Which has more?");
  await expect(col(page, 0).locator(".cell.on")).toHaveCount(2);
  await expect(col(page, 1).locator(".cell.on")).toHaveCount(4);
  await col(page, 1).click();
  await expect(col(page, 1)).toHaveClass(/done/);
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toHaveText(/ 4 fish!$/);
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(["four", "fish"]);
});

test("more: a wrong tap says Try again and dims it; right on the second tap still counts", async ({ page }) => {
  await setDeck(page, [MORE]);
  await col(page, 0).click();
  await expect(col(page, 0)).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await expect.poll(() => spoken(page)).toContain("Try again!");
  await page.waitForTimeout(TAP_GAP);
  await col(page, 1).click();
  await expect(stars(page)).toHaveText("⭐ 1");
});

test("more: a double tap on a wrong column counts once", async ({ page }) => {
  await setDeck(page, [{ type: "more", ask: "fewer", cols: ["apple", "fish", "car"], counts: [3, 1, 5] }]);
  await expect(page.locator("#prompt")).toHaveText("Which has the fewest?");
  await col(page, 2).dblclick();
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
});

test("more: two wrong taps lock it as missed, show and say the answer; ◀ shows it locked", async ({ page }) => {
  await setDeck(page, [{ type: "more", ask: "more", cols: ["apple", "fish", "car"], counts: [3, 1, 5] }, MORE]);
  await expect(page.locator("#prompt")).toHaveText("Which has the most?");
  await col(page, 0).click();
  await page.waitForTimeout(TAP_GAP);
  await col(page, 1).click();
  await expect(col(page, 2)).toHaveClass(/answer/);
  await expect(col(page, 2)).toHaveAttribute("aria-label", "cars column, 5, the answer");
  await expect(page.locator("#msg")).toHaveText("Here it is! 5 cars!");
  await expect.poll(() => spoken(page)).toContain("Here it is!");
  await page.waitForTimeout(TAP_GAP);
  await col(page, 2).click();
  await expect(stars(page)).toHaveText("⭐ 0");
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(col(page, 2)).toHaveClass(/answer/);
  await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
  await col(page, 2).click();
  await expect(stars(page)).toHaveText("⭐ 0");
});

test("more: Help me counts each column and lights up the answer", async ({ page }) => {
  await setDeck(page, [MORE]);
  await page.locator("#hintBtn").click();
  await expect(col(page, 1)).toHaveClass(/hint/);
  await expect.poll(() => spoken(page)).toEqual(["two", "apples", "four", "fish"]);
});

/* ---------- Will it happen? (a quiz question) ---------- */

const face = (page, k) => page.locator(`#choices .face[data-k="${k}"]`);

test("will it happen: the event is told, then each bear lights up as its answer is said", async ({ page }) => {
  await setDeck(page, [CHANCE]);
  await expect(page.locator("#prompt")).toHaveText("Will it happen?");
  await expect(page.locator("#msg")).toHaveText("A fish will drive the bus.");
  await expect(page.locator("#stage .scene")).toHaveAttribute("aria-label", "A fish will drive the bus.");
  await expect(page.locator("#choices .face")).toHaveCount(3);
  await page.evaluate(() => {
    window.__lit = [];
    new MutationObserver(() => document.querySelectorAll(".face.lit").forEach((b) => { if (__lit.at(-1) !== b.dataset.k) __lit.push(b.dataset.k); }))
      .observe(document.getElementById("choices"), { subtree: true, attributes: true });
  });
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["A fish will drive the bus.", "Will it happen?", "It will happen!", "It might happen!", "It won't happen!"]);
  await expect.poll(() => page.evaluate(() => __lit)).toEqual(["will", "might", "wont"]);
  await expect(page.locator(".face.lit")).toHaveCount(0);
});

test("will it happen: right first time gives a star, the answer and the reason", async ({ page }) => {
  await setDeck(page, [CHANCE, MORE]);
  await face(page, "wont").click();
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(face(page, "wont")).toHaveClass(/done/);
  await expect(page.locator("#prompt")).toHaveText("It won't happen!");
  await expect(page.locator("#msg")).toHaveText(/ Fish live in water\. They can't drive!$/);
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(["It won't happen!", "Fish live in water. They can't drive!"]);
});

test("will it happen: one retry, then it locks and shows the answer; a double tap counts once", async ({ page }) => {
  await setDeck(page, [{ type: "chance", ev: "spin" }, { type: "chance", ev: "morning" }]);
  await face(page, "will").dblclick();
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await expect(face(page, "will")).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("Try again! You spin the spinner. It will stop on yellow.");
  await page.waitForTimeout(TAP_GAP);
  await face(page, "wont").click();
  await expect(face(page, "might")).toHaveClass(/answer/);
  await expect(face(page, "might")).toHaveAttribute("aria-label", "It might happen, the answer");
  await expect(page.locator("#msg")).toHaveText("Here it is! It could stop on yellow, or it could stop on blue.");
  await page.waitForTimeout(TAP_GAP);
  await face(page, "might").click();
  await expect(stars(page)).toHaveText("⭐ 0");
  await page.locator("#next").click();
  await face(page, "wont").click();
  await page.waitForTimeout(TAP_GAP);
  await face(page, "will").click(); // right on the second tap still counts
  await expect(stars(page)).toHaveText("⭐ 1");
  await page.locator("#back").click();
  await expect(face(page, "might")).toHaveClass(/answer/);
});

test("will it happen: Help me says the reason and lights up the answer", async ({ page }) => {
  await setDeck(page, [{ type: "chance", ev: "melt" }]);
  await page.locator("#hintBtn").click();
  await expect(face(page, "will")).toHaveClass(/hint/);
  await expect(page.locator("#choices .hint")).toHaveCount(1);
  await expect.poll(() => spoken(page)).toEqual(["Ice always melts when it gets warm."]);
});

test("a hint appears by itself after 10 seconds, not before", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await setDeck(page, [MORE]);
  await page.evaluate(() => resetHint());
  await page.clock.fastForward(5_000);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.fastForward(5_500);
  await expect(col(page, 1)).toHaveClass(/hint/);
});

/* ---------- end of a round (R9-R14) ---------- */

test("all right: the victory shield and stars; Play again starts fresh", async ({ page }) => {
  await setDeck(page, [SORT, GRAPH, MORE]);
  for (const k of ["red", "yellow", "yellow"]) { await bin(page, k).click(); await page.waitForTimeout(TAP_GAP); }
  await page.locator("#next").click();
  for (const i of [0, 1, 0]) { await col(page, i).click(); await page.waitForTimeout(TAP_GAP); }
  await page.locator("#next").click();
  await col(page, 1).click();
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Finish");
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^You got 3 of 3! Here is your shield!/);
  await expect(page.locator("#stage .win .shield")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("🏆");
  await expect.poll(() => spoken(page)).toContain("You got them all! Here is your shield!");
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("ll.plays")));
  expect(Object.values(log.days)[0]["sorting-bears"]).toEqual({ rounds: 1, stars: 3 });
  await page.locator("#next").click();
  expect(await page.evaluate(() => [index, deck.length])).toEqual([0, 5]);
  await expect(stars(page)).toHaveText("⭐ 0");
});

test("▶ leaves a question unanswered: no shield, and Practise again replays just the skipped ones", async ({ page }) => {
  await setDeck(page, [MORE, SORT]);
  await col(page, 1).click();
  await page.locator("#next").click();
  await bin(page, "red").click(); // started, not finished
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await expect(page.locator("#stage .shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(1);
  expect(await page.evaluate(() => [deck[0].type, states[0].placed])).toEqual(["sort", 0]);
  for (const k of ["red", "yellow", "yellow"]) { await bin(page, k).click(); await page.waitForTimeout(TAP_GAP); }
  await page.locator("#next").click();
  await expect(page.locator("#stage .win .shield")).toBeVisible();
});

test("skipping everything gets Let's practise, no shield and no round logged", async ({ page }) => {
  await setDeck(page, [MORE]);
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
  await expect(page.locator("#stage .shield")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("ll.plays"))).toBeNull();
});

/* ---------- keyboard, touch, settings ---------- */

test("keyboard: digits pick a bin or column, arrows move between questions, Esc closes settings", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [SORT, MORE]);
  await page.keyboard.press("1");
  await expect(bin(page, "red").locator(".in")).toHaveCount(1);
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => index)).toBe(1);
  await page.keyboard.press("2");
  await expect(stars(page)).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowLeft");
  expect(await page.evaluate(() => index)).toBe(0);
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#choices button").first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(bin(page, "yellow")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(bin(page, "yellow").locator(".in")).toHaveCount(1);
  await toggleSettings(page);
  await expect(page.locator("#setup")).toHaveClass(/open/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
});

test("browser shortcuts (Ctrl/Alt + key) don't move or answer", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [MORE, MORE]);
  await page.keyboard.press("Control+2");
  await page.keyboard.press("Alt+ArrowRight");
  expect(await page.evaluate(() => index)).toBe(0);
  await expect(stars(page)).toHaveText("⭐ 0");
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
  await expect(chip("round", 10)).toHaveAttribute("aria-pressed", "true");
  for (const m of ["sort", "graph", "more"]) {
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
  await setDeck(page, [SORT, GRAPH, MORE, { type: "more", ask: "fewer", cols: ["chick", "bus", "frog"], counts: [1, 2, 3] }]);
  await bin(page, "yellow").click();
  await page.waitForTimeout(TAP_GAP);
  await bin(page, "red").click();
  await page.locator("#hintBtn").click();
  await toggleSettings(page);
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await page.locator("#next").click();
  for (const i of [0, 1, 0]) { await col(page, i).click(); await page.waitForTimeout(TAP_GAP); }
  await page.locator("#next").click();
  await col(page, 0).click();
  await page.waitForTimeout(TAP_GAP);
  await col(page, 1).click();
  await page.locator("#next").click();
  await page.locator("#hintBtn").click();
  await col(page, 0).click({ force: true }); // hinted columns pulse, so don't wait for it to stand still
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
  await openApp(page, "sorting-bears", { seed: 5, failClips: true });
  await setDeck(page, [SORT]);
  await bin(page, "red").click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["red", "banana"]);
});

test("every control a child can reach has a name", async ({ page }) => {
  for (const q of [SORT, GRAPH, MORE, CHANCE]) {
    await setDeck(page, [q]);
    const unnamed = await page.evaluate(() => [...document.querySelectorAll("button, a")]
      .filter((e) => e.offsetParent !== null && !(e.getAttribute("aria-label") || e.textContent.trim()))
      .map((e) => e.outerHTML.slice(0, 60)));
    expect(unnamed).toEqual([]);
  }
  for (const id of ["prompt", "msg"]) await expect(page.locator(`#${id}`)).toHaveAttribute("aria-live", "polite");
});

// The ◀ ▶ arrows are fixed on screen; nothing a child taps may sit under them, even on small phones.
for (const [w, h] of [[320, 568], [360, 740], [412, 915], [1280, 720], [740, 360], [844, 390]]) {
  test(`at ${w}×${h} everything fits: no sideways scroll, nothing under ◀ ▶, targets at least 44 px`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const problems = [];
    for (const q of [
      { type: "sort", by: "kind", bins: ["animal", "food", "go"], items: ["frog", "apple", "car", "cat", "banana", "bus"] },
      { type: "graph", cols: ["apple", "fish", "car"], pile: [0, 0, 0, 0, 0, 1, 2, 2, 2, 2, 2] },
      { type: "more", ask: "fewer", cols: ["apple", "fish", "car"], counts: [5, 4, 3] },
      { type: "chance", ev: "melt" }, { type: "chance", ev: "spin", solved: true },
    ]) {
      await setDeck(page, [q]);
      if (q.type === "sort") await page.evaluate(() => { states[0].placed = 5; renderQuestion(); });
      if (q.solved) await page.evaluate(() => { states[0].solved = true; renderQuestion(); });
      problems.push(...(await page.evaluate(() => {
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const out = [];
        if (document.documentElement.scrollWidth > innerWidth) out.push("sideways scroll");
        const scene = document.querySelector("#stage .scene");
        if (scene) for (const id of ["prompt", "msg", "choices"]) {
          if (hit(scene.getBoundingClientRect(), document.getElementById(id).getBoundingClientRect())) out.push(`the picture covers #${id}`);
        }
        for (const e of document.querySelectorAll("#choices button, .buttons .btn, #item, #stage .scene, #msg")) {
          const r = e.getBoundingClientRect();
          if (arrows.some((a) => hit(a, r)) || r.bottom > innerHeight || r.right > innerWidth || r.left < 0 || r.top < 0
            || (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44))) out.push(`${deck[0].type}: ${e.id || e.className} ${e.getAttribute("aria-label")}`);
        }
        return out;
      })));
    }
    expect(problems).toEqual([]);
  });
}

test("will it happen: on small phones held sideways, every event fits beside the bears, also after a miss", async ({ page, isMobile }) => {
  test.skip(isMobile, "viewport set explicitly; run once");
  const problems = [];
  for (const [width, height] of [[568, 320], [667, 375], [740, 360]]) {
    await page.setViewportSize({ width, height });
    problems.push(...(await page.evaluate(() => {
      const out = [];
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const parts = ["#stage .scene", "#prompt", "#msg", "#choices", ".buttons", "#back", "#next", "header"];
      for (const e of EVENTS) for (const how of ["open", "tried", "solved"]) {
        stopAudio();
        deck = [{ type: "chance", ev: e.k }]; states = [freshState()]; index = 0;
        states[0].solved = how === "solved";
        renderQuestion();
        if (how === "tried") document.getElementById("msg").textContent = `Try again! ${e.say}`;
        const at = `${innerWidth} ${e.k} ${how}`;
        parts.forEach((a, i) => {
          if (box(a).bottom > innerHeight || box(a).right > innerWidth) out.push(`${at}: ${a} off the screen`);
          parts.slice(i + 1).forEach((b) => { if (hit(box(a), box(b))) out.push(`${at}: ${a} over ${b}`); });
        });
        if (box("#stage .scene").width < 100) out.push(`${at}: tiny picture`);
      }
      return out;
    })));
  }
  expect(problems).toEqual([]);
});
