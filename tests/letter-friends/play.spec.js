// Browser play-through tests for Letter Friends (golden rules R1–R15, C, A, V).
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, swipe, toggleSettings, skipIntro } = require("../helpers");

const current = (page) =>
  page.evaluate(() => (index >= deck.length ? null : { index, type: deck[index].type, l: deck[index].l, answer: deck[index].answer }));

/**
 * Replace the round with fixed questions. Each is [type, letter, upper, choices]: the right choice is the letter (or its
 * picture); ["trace", "m", true] = trace a big M.
 */
async function setDeck(page, qs) {
  await page.evaluate((qs) => {
    stopAudio();
    deck = qs.map(([type, l, upper, choices = []]) => ({ type, l, upper, choices,
      answer: choices.findIndex((c) => (type === "sound" ? wordOf(c).l : c) === l) }));
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
  }, qs);
}

/** Drag a finger (mouse) along stroke n of the letter on the pad, `off` pixels beside the path; part = how much of it. */
async function traceStroke(page, n, { off = 0, part = 1 } = {}) {
  const pts = await page.evaluate(([n, off, part]) => {
    const q = deck[index], m = $("pad").getScreenCTM(), p = pointsOf(STROKES[glyph(q.l, q.upper)][n]);
    return p.slice(0, Math.ceil(p.length * part)).filter((_, i, a) => i % 6 === 0 || i === a.length - 1).map(([x, y]) => [x * m.a + m.e + off, y * m.d + m.f + off]);
  }, [n, off, part]);
  await page.mouse.move(...pts[0]);
  await page.mouse.down();
  for (const p of pts) await page.mouse.move(...p);
  await page.mouse.up();
}
const traced = (page) => page.evaluate(() => [states[index].stroke, states[index].at, states[index].solved]);

/** What the game said: clip texts (in order), then device-voice speech (in order). */
const spoken = (page) =>
  page.evaluate(() => [
    ...window.__clips.map((p) => clipText(decodeURIComponent(p).split("/").pop().replace(/\.wav$/, ""))),
    ...window.__spoken,
  ]);
const clearSpoken = (page) => page.evaluate(() => { window.__spoken.length = 0; window.__clips.length = 0; });
const choice = (page, i) => page.locator(`#stage .choice[data-value="${i}"]`);
const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);

test.beforeEach(async ({ page }) => {
  await openApp(page, "letter-friends", { seed: 5 });
});

test("starts an 8-question round, a mix of all four games, with a spoken question", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(8);
  const types = await page.evaluate(() => deck.map((q) => q.type).sort());
  expect(types).toEqual(["find", "find", "match", "match", "sound", "sound", "trace", "trace"]);
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(1);
  await expect(page.locator("#back")).toBeDisabled();
});

test("Find: the voice names the letter; the prompt doesn't show it", async ({ page }) => {
  await setDeck(page, [["find", "m", true, ["s", "m", "k"]]]);
  await expect(page.locator("#prompt .sr")).toHaveText("M"); // for screen readers only
  const sr = await page.locator("#prompt .sr").boundingBox();
  expect(sr.width).toBeLessThanOrEqual(1);
  await expect(choice(page, 1)).toHaveAttribute("aria-label", "big M");
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["Find the letter", "M."]);
  await clearSpoken(page);
  await choice(page, 1).click();
  await expect(choice(page, 1)).toHaveClass(/done/);
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("This is M!");
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(["This is", "M."]);
});

test("a wrong tap wobbles, dims and says Try again; the second miss locks and shows the answer", async ({ page }) => {
  await setDeck(page, [["find", "b", false, ["d", "p", "b", "q"]], ["find", "a", true, ["a", "s", "k"]]]);
  await choice(page, 0).click();
  await expect(choice(page, 0)).toHaveClass(/wobble/);
  await expect(choice(page, 0)).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await expect.poll(() => spoken(page)).toEqual(["Try again!", "That one is", "D.", "Find the letter", "B."]);
  await page.waitForTimeout(TAP_GAP);
  await clearSpoken(page);
  await choice(page, 1).click();
  await expect(choice(page, 2)).toHaveClass(/answer/);
  await expect(choice(page, 2)).toHaveAttribute("aria-label", "little b, the answer");
  await expect(page.locator("#msg")).toHaveText("Here it is! This is B!");
  await expect.poll(() => spoken(page)).toEqual(["Here it is!", "This is", "B."]);
  // locked: the right answer now changes nothing (R5)
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 2).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
  await expect(page.locator("body")).not.toContainText(/wrong/i);
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(choice(page, 2)).toHaveClass(/answer/);
});

test("right on the second tap still counts (R4); a double tap or mashing counts once (R1)", async ({ page }) => {
  await setDeck(page, [["find", "o", true, ["t", "o", "e"]], ["find", "a", true, ["a", "s", "k"]]]);
  await choice(page, 0).dblclick();
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 1).click();
  await choice(page, 1).click({ force: true });
  await choice(page, 1).click({ force: true });
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  expect(await page.evaluate(() => [index, states[0].solved, states[0].tries])).toEqual([0, true, 1]);
});

test("Match: the big letter looks for its little one, then they stand together; on Medium the little one also looks for its big one", async ({ page }) => {
  await setDeck(page, [["match", "g", false, ["t", "g", "r"]], ["match", "p", true, ["b", "r", "p", "s"]]]);
  await expect(page.locator(".parent")).toHaveAttribute("aria-label", "big G");
  await expect(page.locator(".parent .friend")).toHaveCount(1);
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["This is", "G.", "Find its little letter!"]);
  await choice(page, 1).click();
  await expect(page.locator(".parent .friend")).toHaveCount(2);
  await expect(page.locator(".parent")).toHaveAttribute("aria-label", "big G and little g");
  await expect(page.locator("#msg")).toHaveText(/This is G! They match!$/);
  await page.locator("#next").click();
  await expect(page.locator("#prompt")).toHaveText("Find its big letter!");
  await expect(page.locator(".parent")).toHaveAttribute("aria-label", "little p");
  await expect(choice(page, 2)).toHaveAttribute("aria-label", "big P");
});

test("First sound: says the sound and names every picture; its card lights up as it is named", async ({ page }) => {
  await setDeck(page, [["sound", "m", true, ["sun", "goat", "moon"]]]);
  await expect(page.locator("#prompt")).toHaveText("Which one starts like M?");
  await page.evaluate(() => { window.__lit = []; new MutationObserver(() => {
    const c = document.querySelector(".saying"); if (c && window.__lit.at(-1) !== c.dataset.word) window.__lit.push(c.dataset.word);
  }).observe($("stage"), { subtree: true, attributes: true, attributeFilter: ["class"] }); });
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["M.", "says", "mmm", "Which one starts with that sound?", "sun", "goat", "moon"]);
  await expect.poll(() => page.evaluate(() => window.__lit)).toEqual(["sun", "goat", "moon"]);
  await expect(page.locator(".saying")).toHaveCount(0);
  await clearSpoken(page);
  await choice(page, 2).click();
  await expect(page.locator("#prompt")).toHaveText("Moon starts with M!");
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(["moon", "starts with", "mmm"]);
});

test("Trace: follow each stroke with a finger; wobbly is fine; done counts as right (R7)", async ({ page }) => {
  await setDeck(page, [["trace", "t", true]]);
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["Let's trace the letter", "T.", "Start at the dot, and follow the arrow."]);
  await expect(page.locator("#pad .spot")).toHaveCount(1);
  await traceStroke(page, 0, { off: 9 });
  expect(await traced(page)).toEqual([1, 0, false]);
  await traceStroke(page, 1, { off: -9 });
  expect((await traced(page))[2]).toBe(true);
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#pad")).toHaveClass(/done/);
  await expect(page.locator("#prompt")).toHaveText("This is T!");
});

test("Trace: lifting the finger keeps the ink; going on from the dot finishes; ◀ ▶ keep it too", async ({ page }) => {
  await setDeck(page, [["trace", "l", true], ["find", "a", true, ["a", "s", "k"]]]);
  await traceStroke(page, 0, { part: 0.5 });
  const [, at, solved] = await traced(page);
  expect(solved).toBe(false);
  expect(at).toBeGreaterThan(40);
  await page.locator("#next").click();
  await page.locator("#back").click();
  expect((await traced(page))[1]).toBe(at);
  const from = await page.locator("#pad .spot").boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  const end = await page.evaluate(() => { const m = $("pad").getScreenCTM(); return [[30, 90], [74, 90]].map(([x, y]) => [x * m.a + m.e, y * m.d + m.f]); });
  for (const p of end) await page.mouse.move(...p, { steps: 8 });
  await page.mouse.up();
  expect((await traced(page))[2]).toBe(true);
});

test("Trace: starting far from the dot adds no ink and says where to start; never a miss", async ({ page }) => {
  await setDeck(page, [["trace", "l", true]]);
  const box = await page.locator("#pad").boundingBox();
  for (let i = 0; i < 4; i++) await page.mouse.click(box.x + box.width - 12, box.y + box.height - 12);
  expect(await traced(page)).toEqual([0, 0, false]);
  await expect(page.locator("#pad")).toHaveClass(/pulse/);
  await expect.poll(() => spoken(page)).toEqual(["Start at the dot, and follow the arrow."]); // once, not four times
  expect(await page.evaluate(() => [states[0].lost, states[0].tries])).toEqual([false, 0]);
});

test("Trace: every letter, big and little, can be traced along its path; a circle can't be skipped", async ({ page }) => {
  test.slow();
  const stuck = await page.evaluate(() => {
    const out = [];
    for (const l of LETTERS) for (const upper of [true, false]) {
      deck = [{ type: "trace", l, upper, choices: [], answer: -1 }]; states = deck.map(freshState); index = 0; renderQuestion();
      const m = $("pad").getScreenCTM(), st = states[0], strokes = STROKES[glyph(l, upper)];
      const fire = (type, x, y) => $("pad").dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, clientX: x * m.a + m.e, clientY: y * m.d + m.f }));
      strokes.forEach((d, n) => {
        const pts = pointsOf(d);
        fire("pointerdown", ...pts[0]);
        // a loop's end is beside its start: touching the start must not finish it
        if (pts.length > 60 && (st.stroke !== n || st.at > 30)) out.push(`${glyph(l, upper)} jumps ahead`);
        for (let i = 0; i < pts.length; i += 5) fire("pointermove", ...pts[i]);
        fire("pointermove", ...pts.at(-1));
        fire("pointerup", ...pts.at(-1));
        if (st.stroke !== n + 1) out.push(`${glyph(l, upper)} stroke ${n + 1} stuck at ${st.at}/${pts.length}`);
      });
      if (!st.solved) out.push(`${glyph(l, upper)} not done`);
    }
    return out;
  });
  expect(stuck).toEqual([]);
});

test("Trace by touch: the finger draws and never swipes to the next question", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await setDeck(page, [["trace", "l", true], ["find", "a", true, ["a", "s", "k"]]]);
  const pts = await page.evaluate(() => { const m = $("pad").getScreenCTM(); return pointsOf(STROKES.L[0]).filter((_, i) => i % 6 === 0).concat([[74, 90]]).map(([x, y]) => ({ x: x * m.a + m.e, y: y * m.d + m.f })); });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pts[0]] });
  for (const p of pts) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [p] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  expect(await page.evaluate(() => [index, states[0].solved])).toEqual([0, true]);
});

test("Show me draws the letter and counts as done, also from the keyboard", async ({ page, isMobile }) => {
  await setDeck(page, [["trace", "a", true], ["trace", "i", false], ["find", "a", true, ["a", "s", "k"]]]);
  await expect(page.locator("#hintBtn")).toHaveAttribute("aria-label", "Show me");
  await page.locator("#hintBtn").dblclick();
  await expect(page.locator("#stars")).toHaveText("⭐ 1", { timeout: 8000 });
  await page.locator("#next").click();
  if (isMobile) await page.locator("#hintBtn").click();
  else { await page.locator("body").press("ArrowDown"); await expect(page.locator("#hintBtn")).toBeFocused(); await page.keyboard.press("Enter"); }
  await expect(page.locator("#stars")).toHaveText("⭐ 2", { timeout: 8000 });
  await page.locator("#next").click();
  await expect(page.locator("#hintBtn")).toHaveAttribute("aria-label", "Help me");
});

test("Show me with motion on draws smoothly to the end; ▶ in the middle stops it and leaves the letter unfinished (R8)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await setDeck(page, [["trace", "w", true], ["trace", "l", false]]);
  await page.locator("#hintBtn").click();
  await expect.poll(async () => (await traced(page))[1]).toBeGreaterThan(20);
  await page.locator("#next").click();
  expect(await page.evaluate(() => [index, states[0].solved, demo])).toEqual([1, false, 0]);
  await page.locator("#hintBtn").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1", { timeout: 8000 });
});

test("keys: 1–4 pick an answer; Up/Down move focus and Enter taps", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [["find", "q", false, ["g", "p", "b", "q"]], ["find", "a", true, ["s", "a", "k"]]]);
  await page.keyboard.press("1");
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("4");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(choice(page, 0)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

test("Help me makes the right one glow and asks again", async ({ page }) => {
  await setDeck(page, [["find", "x", true, ["s", "o", "x"]]]);
  await page.locator("#hintBtn").click();
  await expect(choice(page, 2)).toHaveClass(/hint/);
  await expect(page.locator("#stage .hint")).toHaveCount(1);
  await expect.poll(() => spoken(page)).toEqual(["Find the letter", "X."]);
});

test("a hint appears by itself after 10 seconds, not before: a glow, or a pulsing dot when tracing", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await setDeck(page, [["find", "x", true, ["s", "o", "x"]], ["trace", "l", true]]);
  await page.clock.fastForward(5_000);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.fastForward(5_500);
  await expect(page.locator(".hint")).toHaveCount(1);
  await page.locator("#next").click();
  await expect(page.locator("#pad.pulse")).toHaveCount(0);
  await page.clock.fastForward(10_500);
  await expect(page.locator("#pad.pulse")).toHaveCount(1);
  expect((await traced(page))[2]).toBe(false);
});

test("all right: the victory shield, a look-around idea, a logged round, and Play again restarts", async ({ page }) => {
  await setDeck(page, [["find", "x", true, ["s", "o", "x"]], ["trace", "l", false], ["sound", "z", true, ["zebra", "pig", "dog"]]]);
  await choice(page, 2).click();
  await page.locator("#next").click();
  await traceStroke(page, 0);
  await page.locator("#next").click();
  await choice(page, 0).click();
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^You got 3 of 3! Here is your shield!/);
  await expect(page.locator("#finish .win .shield")).toBeVisible();
  await expect(page.locator("#finish")).toContainText("Can you find the first letter of your name, with a grown-up?");
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Play again");
  await expect.poll(() => spoken(page)).toContain("You got them all! Here is your shield!");
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("ll.plays")));
  expect(Object.values(log.days)[0]["letter-friends"]).toEqual({ rounds: 1, stars: 3 });
  await page.locator("#next").click();
  expect((await current(page)).index).toBe(0);
  await expect(page.locator("#progress .dot")).toHaveCount(8);
});

test("▶ leaves questions unanswered; skipping everything gets Let's practise, no shield, no log", async ({ page }) => {
  await setDeck(page, [["find", "x", true, ["s", "o", "x"]], ["trace", "l", true]]);
  await page.locator("#next").click();
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
  await expect(page.locator("#finish .shield")).toHaveCount(0);
  expect(await page.evaluate(() => states.map((s) => [s.solved, s.lost]))).toEqual([[false, false], [false, false]]);
  expect(await page.evaluate(() => localStorage.getItem("ll.plays"))).toBeNull();
});

test("one missed, one trace skipped: no shield, and Practise again replays just those, afresh", async ({ page }) => {
  await setDeck(page, [["find", "x", true, ["s", "o", "x"]], ["trace", "l", true], ["find", "a", true, ["a", "s", "k"]]]);
  await choice(page, 0).click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 1).click();
  await page.locator("#next").click();
  await traceStroke(page, 0, { part: 0.4 });
  await page.locator("#next").click();
  await choice(page, 0).click();
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 3\. Let's practise again!/);
  await expect(page.locator("#finish .shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(2);
  await choice(page, 2).click();
  await page.locator("#next").click();
  expect(await traced(page)).toEqual([0, 0, false]);
  await traceStroke(page, 0);
  await page.locator("#next").click();
  await expect(page.locator("#finish .win .shield")).toBeVisible();
});

test("arrow keys move between questions; browser shortcuts don't", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await page.keyboard.press("ArrowRight");
  expect((await current(page)).index).toBe(1);
  await page.keyboard.press("ArrowLeft");
  expect((await current(page)).index).toBe(0);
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

test("settings: game, level, letters and round size each start a new game; Esc closes", async ({ page }) => {
  await toggleSettings(page);
  await expect(page.locator("#setup")).toHaveClass(/open/);
  await chip(page, "round", 4).click();
  await expect(page.locator("#progress .dot")).toHaveCount(4);
  await expect(chip(page, "round", 4)).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "round", 8)).toHaveAttribute("aria-pressed", "false");
  for (const m of ["match", "trace", "sound", "find"]) {
    await chip(page, "mode", m).click();
    expect(await page.evaluate(() => deck.map((q) => q.type)), m).toEqual([m, m, m, m]);
  }
  await chip(page, "level", "medium").click();
  await expect(page.locator("#stage .choice")).toHaveCount(4);
  await chip(page, "order", "abc").click();
  expect(await page.evaluate(() => deck.map((q) => q.l).join(""))).toBe("abcd");
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
  await expect(page.locator("#settingsBtn")).toHaveAttribute("aria-expanded", "false");
});

test("the last setting can be reached on a phone held sideways", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await toggleSettings(page);
  const last = page.locator('#setup [data-evening-choice="auto"]');
  await last.scrollIntoViewIfNeeded();
  const box = await last.boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(320);
});

test("a quick tap on ⚙ only nudges it; settings need the 2 s hold (C9)", async ({ page }) => {
  await page.locator("#settingsBtn").click();
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
});

test("no missing audio (404) during play in either voice", async ({ page }) => {
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await setDeck(page, [["find", "z", true, ["o", "z", "k"]], ["sound", "y", true, ["pig", "yoyo", "sun"]]]);
  await choice(page, 0).click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 1).click();
  await toggleSettings(page);
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await page.locator("#next").click();
  await page.waitForTimeout(300);
  await choice(page, 1).click();
  await page.waitForTimeout(300);
  const played = await playedClips(page);
  if (!(await page.evaluate(() => CLIPS_RECORDED))) expect(played).toEqual([]);
  else {
    expect(played.some((p) => p.includes("/audio/"))).toBe(true);
    expect(played.some((p) => p.includes("/audio-m/"))).toBe(true);
    expect(played.filter((p) => !clipExists(p))).toEqual([]);
  }
  expect(bad).toEqual([]);
});

test("a clip that fails to play falls back to the device voice", async ({ page }) => {
  await openApp(page, "letter-friends", { seed: 5, failClips: true });
  await setDeck(page, [["find", "z", true, ["o", "z", "k"]]]);
  await page.locator("#sayBtn").click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["Find the letter", "Zed."]);
});

test("the home button goes back to the playroom", async ({ page }) => {
  await expect(page.locator("a.home")).toHaveAttribute("href", "../../micro-apps/index.html");
  await expect(page.locator("a.home")).toHaveAttribute("aria-label", "Home");
});

// The ◀ ▶ arrows are fixed on screen; nothing a child taps may sit under them, even on small phones (C4, C5).
for (const [w, h] of [[320, 568], [360, 740], [390, 844], [568, 320], [844, 390], [412, 915], [768, 1024], [1280, 800]]) {
  test(`at ${w}×${h} everything fits, nothing sits under the ◀ ▶ arrows, targets are 44 px`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const problems = [];
    for (const q of [["find", "m", true, ["m", "s", "k"]], ["find", "b", false, ["b", "d", "p", "q"]], ["match", "w", false, ["w", "m", "v", "y"]],
      ["match", "g", false, ["g", "k", "s"]], ["sound", "w", true, ["watermelon", "elephant", "octopus"]], ["trace", "w", true], ["trace", "g", false], ["trace", "l", false]]) {
      await setDeck(page, [q]);
      for (const answered of [false, true]) {
        if (answered) await page.evaluate(() => { states[0].solved = true; renderQuestion(); });
        problems.push(...(await page.evaluate((tag) => {
          const box = (e) => e.getBoundingClientRect(), arrows = ["back", "next"].map((id) => box(document.getElementById(id)));
          const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
          const els = [...document.querySelectorAll("#stage .choice, #stage .parent, #pad, .buttons .btn, #prompt, #msg, #progress, header a, header button")];
          const out = els.map((e) => [e, box(e)])
            .filter(([e, r]) => arrows.some((a) => hit(a, r)) || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.left < -1 || r.top < -1 ||
              (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44)))
            .map(([e]) => `${tag}: ${e.id || e.className} ${e.getAttribute("aria-label")}`);
          const cards = els.filter((e) => e.matches(".choice, .parent, #prompt, #msg, .btn, .home"));
          cards.forEach((a, i) => cards.slice(i + 1).forEach((b) => { if (hit(box(a), box(b))) out.push(`${tag}: ${a.id || a.className} overlaps ${b.id || b.className}`); }));
          const tops = new Set([...document.querySelectorAll("#stage .choice")].map((e) => Math.round(box(e).top)));
          const n = document.querySelectorAll("#stage .choice").length;
          if (tops.size > 1 && !(tops.size === 2 && n === 4)) out.push(`${tag}: choices wrap unevenly`);
          if (document.documentElement.scrollWidth > innerWidth) out.push(`${tag}: sideways scroll`);
          const h1 = document.querySelector("h1"); if (h1.scrollWidth > h1.clientWidth) out.push("title cut off");
          return out;
        }, `${q[0]} ${q[1]}${answered ? " answered" : ""}`)));
      }
    }
    expect(problems).toEqual([]);
  });
}
