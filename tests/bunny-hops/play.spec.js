// Browser play-through tests for Bunny Hops (golden rules R1–R15, C1–C9, A1–A6, V7).
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, swipe, toggleSettings, skipIntro } = require("../helpers");

// Two small boards used throughout: the bunny starts bottom left, the carrot is two right and one up.
const HOP = { type: "hop", size: 4, start: [0, 3], goal: [2, 2], trees: [], path: ["right", "right", "up"] };
const FIX = { ...HOP, type: "fix", prog: ["right", "right", "down"], mixAt: 2 };

/** Replace the round with fixed puzzles. */
async function setDeck(page, qs) {
  await page.evaluate((qs) => {
    stopAudio();
    deck = qs.map((q) => JSON.parse(JSON.stringify(q)));
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
  }, qs);
}

/** What the game said, in order (clips, then device speech). */
const spoken = (page) =>
  page.evaluate(() => [
    ...window.__clips.map((p) => clipText(decodeURIComponent(p).split("/").pop().replace(/\.wav$/, ""))),
    ...window.__spoken,
  ]);
const dir = (page, d) => page.locator(`#palette .dir[data-dir="${d}"]`);
const card = (page, i) => page.locator(`#prog .card[data-i="${i}"]`);
const cards = (page) => page.locator("#prog .card");
const go = (page) => page.locator("#goBtn");
const st = (page) => page.evaluate(() => ({ ...states[index], running }));
const idle = (page) => page.waitForFunction(() => !running);
async function build(page, steps) {
  for (const d of steps) await dir(page, d).click({ force: true }); // a hinted arrow pulses
}
/** Forget what was said so far (each arrow laid down says its word). */
const hush = (page) => page.evaluate(() => { window.__clips.length = 0; window.__spoken.length = 0; });

test.beforeEach(async ({ page }) => {
  await openApp(page, "bunny-hops", { seed: 5 });
});

test("starts a 5-puzzle round: a board with Bunny and the carrot, and a spoken prompt", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(5);
  await expect(page.locator("#bunny")).toBeVisible();
  await expect(page.locator("#board .carrot")).toHaveCount(1);
  await expect(page.locator("#palette .dir")).toHaveCount(4);
  await expect(page.locator("#back")).toBeDisabled();
  const type = await page.evaluate(() => deck[0].type);
  await expect(page.locator("#prompt")).toHaveText(type === "hop" ? "Help Bunny hop to the carrot!" : "One arrow is mixed up. Fix it!");
  await expect.poll(() => spoken(page)).toContain(type === "hop" ? "Help Bunny hop to the carrot!" : "One arrow is mixed up. Fix it!");
});

test("Hop there: each arrow adds a card and says its word; tapping a card takes it out", async ({ page }) => {
  await setDeck(page, [HOP]);
  await build(page, ["right", "up", "left"]);
  await expect(cards(page)).toHaveCount(3);
  await expect(card(page, 1)).toHaveAttribute("data-dir", "up");
  await expect(card(page, 1)).toHaveAttribute("aria-label", "up, step 2");
  await card(page, 1).click();
  await expect(cards(page)).toHaveCount(2);
  expect(await page.evaluate(() => states[0].prog)).toEqual(["right", "left"]);
  await expect.poll(() => spoken(page)).toEqual(["right", "up", "left"]);
});

test("Hop there: a path that reaches the carrot runs step by step, then scores a star", async ({ page }) => {
  await setDeck(page, [HOP, HOP]);
  await build(page, ["right", "right", "up"]);
  await hush(page);
  await go(page).click();
  await idle(page);
  expect(await st(page)).toMatchObject({ solved: true, tries: 0 });
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("Yum! Bunny got the carrot!");
  await expect(page.locator("#progress .dot.on")).toHaveCount(1);
  const said = await spoken(page);
  expect(said.slice(0, 4)).toEqual(["Go!", "right", "right", "up"]);
  expect(said).toContain("Yum! Bunny got the carrot!");
  // the bunny ends on the carrot
  expect(await page.evaluate(() => bunnyAt)).toEqual([2, 2]);
  // locked: more arrows change nothing
  await expect(dir(page, "left")).toBeDisabled();
  await dir(page, "left").click({ force: true });
  await expect(cards(page)).toHaveCount(3);
});

test("Hop there: the first run that misses is the one retry; the cards stay to fix, and right then still counts", async ({ page }) => {
  await setDeck(page, [HOP]);
  await build(page, ["right", "up"]);
  await go(page).click();
  await idle(page);
  expect(await st(page)).toMatchObject({ solved: false, lost: false, tries: 1 });
  await expect(page.locator("#msg")).toHaveText("Try again! Bunny didn't land on the carrot. Look at the path!");
  await expect.poll(() => spoken(page)).toContain("Try again!");
  await expect(cards(page)).toHaveCount(2);
  expect(await page.evaluate(() => bunnyAt)).toEqual([1, 2]); // stays where the run ended, to see what happened
  await card(page, 1).click();
  expect(await page.evaluate(() => bunnyAt)).toEqual([0, 3]); // a change sends Bunny home, ready to run
  await build(page, ["right", "up"]);
  await page.waitForTimeout(TAP_GAP);
  await go(page).click();
  await idle(page);
  expect(await st(page)).toMatchObject({ solved: true, tries: 1 });
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("Hop there: two runs that miss lock it as missed and show and say the path", async ({ page }) => {
  await setDeck(page, [HOP, HOP]);
  await build(page, ["up"]);
  await go(page).click();
  await idle(page);
  await page.waitForTimeout(TAP_GAP);
  await go(page).click();
  await idle(page);
  expect(await st(page)).toMatchObject({ solved: false, lost: true, tries: 2 });
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect(page.locator("#msg")).toHaveText("Here it is!");
  await expect(page.locator("#prog")).toHaveClass(/answer/);
  await expect(page.locator("#prog")).toHaveAttribute("aria-label", /the answer/);
  await expect(cards(page)).toHaveCount(3);
  expect(await cards(page).evaluateAll((cs) => cs.map((c) => c.dataset.dir))).toEqual(["right", "right", "up"]);
  await expect.poll(async () => (await spoken(page)).slice(-5)).toEqual(["Here it is!", "right", "right", "up", "Yum! Bunny got the carrot!"]);
  await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
  // locked stays locked: Go and the arrows do nothing
  await page.waitForTimeout(TAP_GAP);
  await dir(page, "left").click({ force: true });
  await go(page).click({ force: true });
  expect(await st(page)).toMatchObject({ lost: true, tries: 2, solved: false });
});

test("a bump into the edge stops the run and says Bump!", async ({ page }) => {
  await setDeck(page, [HOP]);
  await build(page, ["down", "right"]);
  await hush(page);
  await go(page).click();
  await idle(page);
  const said = await spoken(page);
  expect(said.slice(0, 3)).toEqual(["Go!", "down", "Bump!"]);
  expect(said).not.toContain("right");
});

test("a tree is a bump too", async ({ page }) => {
  await setDeck(page, [{ ...HOP, trees: [[1, 3]], path: ["up", "right", "right"] }]);
  await expect(page.locator("#board .tree")).toHaveCount(1);
  await build(page, ["right"]);
  await hush(page);
  await go(page).click();
  await idle(page);
  expect((await spoken(page)).slice(0, 3)).toEqual(["Go!", "right", "Bump!"]);
});

test("R1: a double tap on Go runs once and counts once; taps during a run are ignored", async ({ page }) => {
  await setDeck(page, [HOP]);
  await build(page, ["up"]);
  await go(page).dblclick();
  await idle(page);
  expect(await st(page)).toMatchObject({ tries: 1, prog: ["up"] });
  expect((await spoken(page)).filter((s) => s === "Go!")).toHaveLength(1);
  // while Bunny runs (a real run takes a second or more), arrows, cards and Go wait
  await page.waitForTimeout(TAP_GAP);
  const during = await page.evaluate(() => {
    pressGo();
    const was = running;
    tapLock = 0; pressGo(); tapDir("left"); tapCard(0);
    return [was, states[0].prog.slice(), states[0].tries];
  });
  expect(during).toEqual([true, ["up"], 1]);
});

test("Go with no cards asks for arrows and counts nothing", async ({ page }) => {
  await setDeck(page, [HOP]);
  await go(page).click();
  await expect(page.locator("#msg")).toHaveText("Tap the arrows to make a path!");
  expect(await st(page)).toMatchObject({ tries: 0 });
});

test("a full program can't grow past the level's card limit", async ({ page }) => {
  await setDeck(page, [HOP]);
  const max = await page.evaluate(() => LEVELS[level].maxCards);
  for (let i = 0; i < max + 2; i++) await dir(page, "up").click();
  await expect(cards(page)).toHaveCount(max);
});

test("Fix it: a card that is fine wobbles, says Try again and dims; the mixed-up card opens for a new arrow", async ({ page }) => {
  await setDeck(page, [FIX]);
  await expect(page.locator("#prompt")).toHaveText("One arrow is mixed up. Fix it!");
  await expect(cards(page)).toHaveCount(3);
  await expect(dir(page, "up")).toBeDisabled();
  await card(page, 0).click();
  await expect(card(page, 0)).toHaveClass(/wobble/);
  await expect(card(page, 0)).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("Try again! Press Go, and watch where Bunny hops!");
  expect(await st(page)).toMatchObject({ tries: 1 });
  await page.waitForTimeout(TAP_GAP);
  await card(page, 2).click();
  await expect(card(page, 2)).toHaveClass(/picked/);
  await expect(page.locator("#msg")).toHaveText("Which way should Bunny go?");
  await expect(dir(page, "up")).toBeEnabled();
  await dir(page, "up").click();
  await idle(page);
  expect(await st(page)).toMatchObject({ solved: true, tries: 1 });
  await expect(card(page, 2)).toHaveAttribute("data-dir", "up");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  expect(await page.evaluate(() => bunnyAt)).toEqual([2, 2]);
});

test("Fix it: Go only watches the mixed-up path; it is never a mistake", async ({ page }) => {
  await setDeck(page, [FIX]);
  await go(page).click();
  await idle(page);
  expect((await spoken(page)).slice(0, 5)).toEqual(["Go!", "right", "right", "down", "Bump!"]);
  expect(await st(page)).toMatchObject({ tries: 0, solved: false });
  expect(await page.evaluate(() => bunnyAt)).toEqual([2, 3]);
  await expect(page.locator("#msg")).toHaveText("Tap the mixed-up arrow!");
});

test("Fix it: an arrow that doesn't fix it runs, misses and uses the retry; a second miss locks and shows the fix", async ({ page }) => {
  await setDeck(page, [FIX, HOP]);
  await card(page, 2).click();
  await dir(page, "left").click();
  await idle(page);
  expect(await st(page)).toMatchObject({ tries: 1, solved: false, lost: false });
  await expect(page.locator("#msg")).toHaveText("Try again! Bunny didn't land on the carrot. Look at the path!");
  await expect(card(page, 2)).toHaveAttribute("data-dir", "down"); // back to how it was
  await expect(dir(page, "left")).toHaveClass(/tried/);
  await page.waitForTimeout(TAP_GAP);
  await card(page, 2).click();
  await dir(page, "right").click();
  await idle(page);
  expect(await st(page)).toMatchObject({ lost: true, solved: false });
  await expect(card(page, 2)).toHaveAttribute("data-dir", "up");
  await expect(card(page, 2)).toHaveClass(/answer/);
  await expect(card(page, 2)).toHaveAttribute("aria-label", /the answer/);
  await expect.poll(() => spoken(page)).toContain("Here it is!");
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
});

test("R5: going back shows a locked puzzle as it ended, and it can't be answered again", async ({ page }) => {
  await setDeck(page, [HOP, HOP]);
  await build(page, ["right", "right", "up"]);
  await go(page).click();
  await idle(page);
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(page.locator("#prompt")).toHaveText("Yum! Bunny got the carrot!");
  expect(await page.evaluate(() => bunnyAt)).toEqual([2, 2]);
  await expect(dir(page, "up")).toBeDisabled();
  await expect(go(page)).toBeDisabled();
});

test("R6: ▶ leaves a puzzle unanswered; skipping everything says Let's practise and logs nothing", async ({ page }) => {
  await setDeck(page, [HOP, FIX]);
  await page.locator("#next").click();
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
  await expect(page.locator(".shield")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("ll.plays"))).toBeNull();
});

test("all right: the victory shield and a logged round; Play again starts fresh", async ({ page }) => {
  await setDeck(page, [HOP, FIX]);
  await build(page, ["right", "right", "up"]);
  await go(page).click();
  await idle(page);
  await page.locator("#next").click();
  await card(page, 2).click();
  await dir(page, "up").click();
  await idle(page);
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^You got 2 of 2! Here is your shield!/);
  await expect(page.locator(".win .shield")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("🏆");
  await expect.poll(() => spoken(page)).toContain("You got them all! Here is your shield!");
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem("ll.plays"))).v).toBe(1);
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Play again");
  await page.locator("#next").click();
  expect(await page.evaluate(() => [index, deck.length])).toEqual([0, 5]);
});

test("one missed: no shield, and Practise again replays just that puzzle", async ({ page }) => {
  await setDeck(page, [HOP, FIX]);
  await build(page, ["right", "right", "up"]);
  await go(page).click();
  await idle(page);
  await page.locator("#next").click();
  await card(page, 0).click();
  await page.waitForTimeout(TAP_GAP);
  await card(page, 1).click();
  await idle(page);
  expect(await st(page)).toMatchObject({ lost: true });
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await expect(page.locator(".shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(1);
  expect(await page.evaluate(() => deck[0].type)).toBe("fix");
  await card(page, 2).click();
  await dir(page, "up").click();
  await idle(page);
  await page.locator("#next").click();
  await expect(page.locator(".win .shield")).toBeVisible();
});

test("💡 Help me lights the next arrow and says it; then Go once the path is ready", async ({ page }) => {
  await setDeck(page, [HOP]);
  await page.locator("#hintBtn").click();
  await expect(dir(page, "right")).toHaveClass(/hint/);
  await expect.poll(() => spoken(page)).toEqual(["Next,", "right"]);
  await build(page, ["right", "right", "up"]);
  await page.locator("#hintBtn").click();
  await expect(go(page)).toHaveClass(/hint/);
  await expect(page.locator("#msg")).toHaveText("Now press Go!");
});

test("💡 Help me with a path that bumps points at the card to take out", async ({ page }) => {
  await setDeck(page, [HOP]);
  await build(page, ["right", "down"]);
  await page.locator("#hintBtn").click();
  await expect(card(page, 1)).toHaveClass(/hint/);
  await expect(page.locator("#msg")).toHaveText("Tap this arrow to take it out.");
});

test("💡 Help me in Fix it lights the mixed-up card, then the arrow that fixes it", async ({ page }) => {
  await setDeck(page, [FIX]);
  await page.locator("#hintBtn").click();
  await expect(card(page, 2)).toHaveClass(/hint/);
  await card(page, 2).click({ force: true });
  await page.locator("#hintBtn").click();
  await expect(dir(page, "up")).toHaveClass(/hint/);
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

test("keyboard: arrow keys add arrows, Backspace takes one out, Enter on the board runs, PageDown/PageUp move", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [HOP, FIX]);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("ArrowUp");
  expect(await page.evaluate(() => states[0].prog)).toEqual(["right", "right", "up"]);
  await page.keyboard.press("g");
  await idle(page);
  expect(await st(page)).toMatchObject({ solved: true });
  await page.keyboard.press("PageDown");
  expect(await page.evaluate(() => index)).toBe(1);
  // Fix it: a number picks a card, then an arrow key fixes it
  await page.keyboard.press("3");
  await expect(card(page, 2)).toHaveClass(/picked/);
  await page.keyboard.press("ArrowUp");
  await idle(page);
  expect(await st(page)).toMatchObject({ solved: true });
  await page.keyboard.press("PageUp");
  expect(await page.evaluate(() => index)).toBe(0);
  // browser shortcuts don't play
  await page.keyboard.press("Alt+ArrowRight");
  expect(await page.evaluate(() => [index, states[0].prog.length])).toEqual([0, 3]);
});

test("Esc closes the settings", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await toggleSettings(page);
  await expect(page.locator("#setup")).toHaveClass(/open/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
});

test("swipe left goes to the next puzzle, swipe right goes back", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await swipe(page, -150);
  expect(await page.evaluate(() => index)).toBe(1);
  await swipe(page, 150);
  expect(await page.evaluate(() => index)).toBe(0);
});

test("settings: game, level and round size each start a new game", async ({ page }) => {
  const chip = (g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
  await toggleSettings(page);
  await chip("round", 8).click();
  await expect(page.locator("#progress .dot")).toHaveCount(8);
  await expect(chip("round", 8)).toHaveAttribute("aria-pressed", "true");
  await chip("mode", "fix").click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "fix"))).toBe(true);
  await chip("mode", "hop").click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "hop"))).toBe(true);
  await chip("level", "medium").click();
  expect(await page.evaluate(() => deck.every((q) => q.size === LEVELS.medium.size))).toBe(true);
  await expect(page.locator("#board .cell")).toHaveCount(await page.evaluate(() => LEVELS.medium.size ** 2));
  await page.locator("h1").click();
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
});

test("no missing audio (404) during play in either voice", async ({ page }) => {
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await setDeck(page, [HOP, FIX]);
  await build(page, ["down"]);
  await go(page).click();
  await idle(page);
  await toggleSettings(page);
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(TAP_GAP);
  await card(page, 0).click();
  await build(page, ["right", "right", "up"]);
  await go(page).click();
  await idle(page);
  await page.locator("#next").click();
  await page.locator("#hintBtn").click();
  await page.waitForTimeout(300);
  const played = await playedClips(page);
  expect(played.some((p) => p.includes("/audio-m/"))).toBe(true);
  expect(played.filter((p) => !clipExists(p))).toEqual([]);
  expect(bad).toEqual([]);
});

test("a clip that fails to play falls back to the device voice", async ({ page }) => {
  await openApp(page, "bunny-hops", { seed: 5, failClips: true });
  await page.evaluate(() => { CLIPS_RECORDED = true; });
  await setDeck(page, [HOP]);
  await dir(page, "up").click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["up"]);
  expect(await playedClips(page)).toEqual(["/apps/bunny-hops/audio/dir-up.wav"]);
});

// C4/C5: everything fits one screen, nothing sideways, nothing under the fixed ◀ ▶, targets at least 44 px.
for (const [w, h] of [[320, 568], [360, 740], [412, 915], [1280, 720], [740, 360]]) {
  test(`at ${w}×${h} everything fits and nothing a child taps sits under ◀ ▶`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const problems = [];
    for (const lv of ["easy", "medium"]) {
      await page.evaluate((lv) => { level = lv; }, lv);
      const L = await page.evaluate((lv) => LEVELS[lv], lv);
      const q = { type: "hop", size: L.size, start: [0, L.size - 1], goal: [1, L.size - 1], trees: [], path: ["right"] };
      await setDeck(page, [q]);
      await page.evaluate((n) => { states[0].prog = Array(n).fill("up"); renderQuestion(); }, L.maxCards);
      problems.push(...(await page.evaluate((lv) => {
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const out = [];
        const board = document.getElementById("board").getBoundingClientRect();
        for (const e of document.querySelectorAll("#prog .card, #palette button, .buttons .btn")) {
          if (hit(board, e.getBoundingClientRect())) out.push(`${lv}: ${e.id || e.className} covers the board`);
        }
        if (document.documentElement.scrollWidth > innerWidth) out.push(`${lv}: sideways scroll`);
        for (const e of document.querySelectorAll("#board, #prog .card, #palette button, .buttons .btn, #prompt")) {
          const r = e.getBoundingClientRect();
          const tap = e.tagName === "BUTTON";
          if ((tap && arrows.some((a) => hit(a, r))) || r.bottom > innerHeight + 0.5 || r.right > innerWidth || r.left < 0 || r.top < 0 || (tap && (r.width < 44 || r.height < 44)))
            out.push(`${lv}: ${e.id || e.className} ${e.getAttribute("aria-label") || ""} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
        return out;
      }, lv)));
    }
    expect(problems).toEqual([]);
  });
}
