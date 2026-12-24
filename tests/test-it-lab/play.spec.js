// Browser play-through tests for Test It Lab: guess (never wrong), test (the experiment runs), find out (a quiz question).
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, swipe, toggleSettings, skipIntro } = require("../helpers");

async function setDeck(page, qs) {
  await page.evaluate((qs) => {
    stopAudio();
    deck = qs;
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
  }, qs);
}
/** Names of the clips played so far, in order. */
const said = async (page) => (await playedClips(page)).map((p) => p.split("/").pop().replace(".wav", ""));
const pickBtn = (page, k) => page.locator(`#choices .pick[data-k="${k}"]`);
const go = (page) => page.locator("#choices .go");
const stars = (page) => page.locator("#stars");
const gap = (page) => page.waitForTimeout(TAP_GAP);
const step = (page) => page.locator("#loop");
/** Guess k, press Test it, and wait until the experiment has run. */
async function tryOut(page, k) {
  await pickBtn(page, k).click();
  await gap(page);
  await go(page).click();
  await expect(page.locator("#choices .pick").first()).toBeVisible();
  await page.waitForTimeout(50);
}

const FLOAT = { type: "float", items: ["apple"], opts: ["float", "sink"], a: 0 };
const FLOAT3 = { type: "float", ask: "sink", items: ["bottle", "brick", "woodspoon"], opts: ["bottle", "brick", "woodspoon"], a: 1 };
const RAMP = { type: "ramp", race: "rough", opts: ["bumpy", "smooth"], a: 1 };
const SOAK = { type: "soak", opts: ["foil", "sponge", "lid"], a: 1 };
const BRIDGE = { type: "bridge", flip: false };

// Calm motion: the 🧪 button pulses until it is tapped, and Playwright waits for a button to hold still. One test below plays with motion on.
test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); await openApp(page, "test-it-lab", { seed: 5 }); });

test("starts a 6-question round at the guess step and says the first prompt", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(6);
  await expect(page.locator("h1")).toHaveText("Test It Lab");
  await expect(page.locator("a.home")).toHaveAttribute("href", "../../micro-apps/index.html");
  await expect(page.locator("#back")).toBeDisabled();
  await expect(step(page)).toHaveAttribute("aria-label", "Step 1 of 3: Guess");
  await expect.poll(async () => (await said(page)).length).toBeGreaterThan(0);
});

/* ---------- the loop ---------- */

test("guess, test, find out: the picture shows the result, then the child says what happened", async ({ page }) => {
  await setDeck(page, [FLOAT, RAMP]);
  await expect(page.locator("#prompt")).toHaveText("A whole apple. What's your guess?");
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["i-apple", "your-guess", "o-float", "o-sink"]);
  await pickBtn(page, "float").click();
  await expect(step(page)).toHaveAttribute("aria-label", "Step 2 of 3: Test");
  await expect(page.locator("#msg")).toHaveText("You guessed float.");
  await expect.poll(async () => (await said(page)).slice(-3)).toEqual(["you-guessed", "o-float", "lets-test"]);
  await gap(page);
  await go(page).click();
  await expect(page.locator("#prompt")).toHaveText("What did it do?");
  await expect(step(page)).toHaveAttribute("aria-label", "Step 3 of 3: Find out");
  await expect(page.locator("#stage .frame")).toHaveAttribute("aria-label", "a whole apple floats on top");
  await expect(stars(page)).toHaveText("⭐ 0"); // a guess earns nothing and costs nothing
  await pickBtn(page, "float").click();
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toHaveText("It floats! It is light for its size. Just like you guessed!");
  await expect.poll(async () => (await said(page)).slice(-2)).toEqual(["fact-float", "matched"]);
});

test("a guess that doesn't match is never wrong: no Try again, no lost try, and a full star after", async ({ page }) => {
  await setDeck(page, [FLOAT]);
  await tryOut(page, "sink");
  expect(await said(page)).not.toContain("try-again");
  expect(await page.evaluate(() => [states[0].tries, states[0].wrong.length, states[0].lost])).toEqual([0, 0, false]);
  await pickBtn(page, "float").click();
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toContainText("What a surprise! Testing helps us find out.");
});

test("a double tap on a guess only guesses; it doesn't start the test too", async ({ page }) => {
  await setDeck(page, [FLOAT3]);
  await pickBtn(page, "bottle").dblclick();
  await expect(go(page)).toBeVisible();
  expect(await page.evaluate(() => states[0].phase)).toBe("test");
});

test("leaving while an experiment runs is safe: coming back shows the result and its question", async ({ page }) => {
  await setDeck(page, [RAMP, FLOAT]);
  await pickBtn(page, "bumpy").click();
  await gap(page);
  await go(page).click();
  await page.locator("#next").click();
  await page.waitForTimeout(700); // longer than the run: it must not redraw over the next question
  await expect(page.locator("#prompt")).toHaveText("A whole apple. What's your guess?");
  await page.locator("#back").click();
  await expect(page.locator("#prompt")).toHaveText("Which car went farther?");
  await pickBtn(page, "smooth").click();
  await expect(stars(page)).toHaveText("⭐ 1");
});

test("with motion on, the experiment plays before the question is asked", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await setDeck(page, [RAMP]);
  await pickBtn(page, "smooth").click();
  await gap(page);
  await go(page).click({ force: true }); // the button pulses gently
  await expect(page.locator("#stage .scene.run")).toBeVisible();
  await expect(page.locator("#choices button")).toHaveCount(0);
  await expect(page.locator("#prompt")).toHaveText("Which car went farther?", { timeout: 5000 });
  await expect(page.locator("#choices .pick")).toHaveCount(2);
});

test("bridges: test one, try to beat it, then say which held more", async ({ page }) => {
  await setDeck(page, [BRIDGE]);
  await expect(page.locator("#prompt")).toHaveText("Which paper bridge will be strong?");
  await tryOut(page, "flat");
  await expect(page.locator("#prompt")).toHaveText("It held one bear. Can you build a stronger bridge?");
  await expect(pickBtn(page, "flat")).toBeDisabled();
  await expect(pickBtn(page, "flat")).toHaveAttribute("aria-label", "the flat paper, held 1 bear");
  await tryOut(page, "tube");
  await expect(page.locator("#prompt")).toHaveText("Which bridge held more bears?");
  await expect(page.locator("#choices .pick")).toHaveCount(2);
  await pickBtn(page, "tube").click();
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toHaveText("Folding or rolling makes the same paper much stronger!");
});

test("bridges: starting with strong ones still gets to the flat one, with only new ones named", async ({ page }) => {
  await setDeck(page, [BRIDGE]);
  await tryOut(page, "fold");
  await expect(page.locator("#prompt")).toHaveText("It held all five bears! Now test another one.");
  await expect.poll(async () => (await said(page)).slice(-3)).toEqual(["another", "b-flat", "b-tube"]);
  await tryOut(page, "tube");
  await tryOut(page, "flat");
  await expect(page.locator("#prompt")).toHaveText("Which bridge held more bears?");
  await expect(pickBtn(page, "fold")).toBeVisible();
});

/* ---------- find out is a quiz question (R1-R6) ---------- */

test("a wrong tap says Try again and dims it; right on the second tap still counts", async ({ page }) => {
  await setDeck(page, [SOAK]);
  await tryOut(page, "sponge");
  await pickBtn(page, "foil").dblclick({ force: true });
  await expect(pickBtn(page, "foil")).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("Try again! Look at the picture.");
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await gap(page);
  await pickBtn(page, "sponge").click();
  await expect(stars(page)).toHaveText("⭐ 1");
});

test("two wrong taps lock it as missed, show and say the answer; ◀ shows it locked", async ({ page }) => {
  await setDeck(page, [FLOAT3, RAMP]);
  await tryOut(page, "bottle");
  await expect(page.locator("#prompt")).toHaveText("Which one sank?");
  await pickBtn(page, "bottle").click();
  await gap(page);
  await pickBtn(page, "woodspoon").click();
  await expect(pickBtn(page, "brick")).toHaveClass(/answer/);
  await expect(pickBtn(page, "brick")).toHaveAttribute("aria-label", "a clay brick, the answer");
  await expect(page.locator("#msg")).toHaveText("Here it is! It sinks! It is heavy for its size.");
  await expect.poll(async () => (await said(page)).slice(-3)).toEqual(["here-it-is", "i-brick", "fact-sink"]);
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
  await pickBtn(page, "brick").click();
  await expect(stars(page)).toHaveText("⭐ 0");
});

test("Help me never gives the guess away, and lights up the answer only after the test", async ({ page }) => {
  await setDeck(page, [SOAK]);
  await page.locator("#hintBtn").click();
  await expect(page.locator("#choices .hint")).toHaveCount(3);
  await expect.poll(() => said(page)).toEqual(["any-guess"]);
  await pickBtn(page, "lid").click({ force: true });
  await gap(page);
  await page.locator("#hintBtn").click();
  await expect(go(page)).toHaveClass(/hint/);
  await go(page).click({ force: true });
  await expect(page.locator("#prompt")).toHaveText("Which one soaked up the water?");
  await page.locator("#hintBtn").click();
  await expect(page.locator("#choices .hint")).toHaveCount(1);
  await expect(pickBtn(page, "sponge")).toHaveClass(/hint/);
});

test("a hint appears by itself after 10 seconds, not before", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await setDeck(page, [SOAK]);
  await page.evaluate(() => { states[0].phase = "find"; renderQuestion(); });
  await page.clock.fastForward(5_000);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.fastForward(5_500);
  await expect(pickBtn(page, "sponge")).toHaveClass(/hint/);
});

/* ---------- end of a round (R9-R14) ---------- */

test("all right: the victory shield and stars; Play again starts fresh", async ({ page }) => {
  await setDeck(page, [FLOAT, RAMP]);
  await tryOut(page, "sink");
  await pickBtn(page, "float").click();
  await page.locator("#next").click();
  await tryOut(page, "smooth");
  await pickBtn(page, "smooth").click();
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Finish");
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^You got 2 of 2! Here is your shield!/);
  await expect(page.locator("#stage .win .shield")).toBeVisible();
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("ll.plays")));
  expect(Object.values(log.days)[0]["test-it-lab"]).toEqual({ rounds: 1, stars: 2 });
  await page.locator("#next").click();
  expect(await page.evaluate(() => [index, deck.length])).toEqual([0, 6]);
  await expect(stars(page)).toHaveText("⭐ 0");
});

test("▶ leaves an experiment unanswered: no shield, and Practise again starts it from the guess", async ({ page }) => {
  await setDeck(page, [FLOAT, SOAK]);
  await tryOut(page, "float");
  await pickBtn(page, "float").click();
  await page.locator("#next").click();
  await tryOut(page, "foil"); // tested, but never said what happened
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await expect(page.locator("#stage .shield")).toHaveCount(0);
  await page.locator("#practise").click();
  expect(await page.evaluate(() => [deck.length, deck[0].type, states[0].phase])).toEqual([1, "soak", "guess"]);
  await tryOut(page, "sponge");
  await pickBtn(page, "sponge").click();
  await page.locator("#next").click();
  await expect(page.locator("#stage .win .shield")).toBeVisible();
});

/* ---------- keyboard, touch, settings ---------- */

test("keyboard: a whole experiment by digits, Enter and arrows; Esc closes settings", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [RAMP, FLOAT]);
  await page.keyboard.press("Control+2");
  await page.keyboard.press("Alt+ArrowRight");
  expect(await page.evaluate(() => [index, states[0].phase])).toEqual([0, "guess"]);
  await page.keyboard.press("2");
  await expect(go(page)).toBeFocused();
  await gap(page);
  await page.keyboard.press("Enter");
  await expect(page.locator("#prompt")).toHaveText("Which car went farther?");
  await expect(pickBtn(page, "bumpy")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(stars(page)).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => index)).toBe(1);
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

test("settings: the level, the game and the round size each start a new game", async ({ page }) => {
  const chip = (g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
  await toggleSettings(page);
  await chip("round", 8).click();
  await expect(page.locator("#progress .dot")).toHaveCount(8);
  for (const m of ["ramp", "soak", "bridge", "float"]) {
    await chip("mode", m).click();
    expect(await page.evaluate(() => [index, deck.every((q) => q.type === mode)])).toEqual([0, true]);
  }
  expect(await page.evaluate(() => deck.every((q) => q.opts.length === 2))).toBe(true);
  await chip("level", "medium").click();
  expect(await page.evaluate(() => deck.every((q) => q.opts.length === 3))).toBe(true);
  await expect(chip("level", "medium")).toHaveAttribute("aria-pressed", "true");
});

test("no missing audio (404) during play in either voice", async ({ page }) => {
  test.slow();
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  for (const voice of ["girl", "boy"]) {
    await page.evaluate((v) => { document.getElementById("voice").value = v; }, voice);
    await setDeck(page, [FLOAT, FLOAT3, RAMP, SOAK]);
    for (const [g, miss, right] of [["sink", "sink", "float"], ["bottle", "bottle", "brick"], ["smooth", "bumpy", "smooth"], ["foil", "lid", "sponge"]]) {
      await tryOut(page, g);
      await page.waitForTimeout(150);
      await pickBtn(page, miss).click();
      await gap(page);
      await page.locator("#hintBtn").click();
      await page.waitForTimeout(100);
      await pickBtn(page, right).click({ force: true });
      await page.waitForTimeout(150);
      await page.locator("#next").click();
    }
    await page.waitForTimeout(100);
    const played = await playedClips(page);
    expect(played.length).toBeGreaterThan(30);
    expect(played.every((p) => p.includes(voice === "boy" ? "/audio-m/" : "/audio/"))).toBe(true);
    expect(played.filter((p) => !clipExists(p))).toEqual([]);
  }
  expect(await page.evaluate(() => CLIPS_RECORDED)).toBe(true);
  expect(bad).toEqual([]);
});

test("a clip that fails to play falls back to the device voice", async ({ page }) => {
  await openApp(page, "test-it-lab", { seed: 5, failClips: true });
  await setDeck(page, [FLOAT]);
  await pickBtn(page, "sink").click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["You guessed", "Sink.", "Let's test it!"]);
});

test("every control a child can reach has a name, at every step", async ({ page }) => {
  for (const q of [FLOAT, FLOAT3, RAMP, SOAK, BRIDGE]) for (const phase of ["guess", "test", "find"]) {
    await setDeck(page, [q]);
    expect(await page.evaluate((p) => {
      states[0].phase = p; states[0].guess = 0; renderQuestion();
      return [...document.querySelectorAll("button, a, [role=img]")]
        .filter((e) => e.offsetParent !== null && !(e.getAttribute("aria-label") || e.textContent.trim())).map((e) => e.outerHTML.slice(0, 60));
    }, phase)).toEqual([]);
  }
  for (const id of ["prompt", "msg"]) await expect(page.locator(`#${id}`)).toHaveAttribute("aria-live", "polite");
});

for (const [w, h] of [[320, 568], [568, 320], [360, 740], [390, 844], [768, 1024], [1280, 720], [740, 360], [844, 390]]) {
  test(`at ${w}×${h} everything fits: no scroll, nothing cut off or under ◀ ▶, targets at least 44 px`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const problems = await page.evaluate(() => {
      const out = [], hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      level = "medium";
      const qs = [...THINGS.map((t) => ({ type: "float", items: [t.k], opts: ["float", "sink"], a: 0 })),
        { type: "float", ask: "sink", items: ["bottle", "brick", "woodspoon"], opts: ["bottle", "brick", "woodspoon"], a: 1 },
        ...RACES.map((r) => ({ type: "ramp", race: r.k, opts: r.more ? [...r.lanes, r.more] : r.lanes, a: 0 })),
        { type: "soak", opts: ["foil", "cloth", "lid"], a: 1 }, { type: "soak", opts: ["wax", "towel", "sponge"], a: 1 }, { type: "bridge", flip: true }];
      const steps = [["guess", {}], ["test", { phase: "test", guess: 0 }], ["find", { phase: "find", tested: ["flat", "fold"] }], ["solved", { solved: true, tested: ["flat", "fold"] }],
        ["lost", { lost: true, tested: ["tube", "flat"] }], ["beat it", { tested: ["flat"] }], ["another", { tested: ["fold", "tube"] }]];
      for (const q of qs) for (const [how, set] of steps) {
        stopAudio();
        deck = Array(8).fill(q); states = deck.map(freshState); index = 0;
        Object.assign(states[0], JSON.parse(JSON.stringify(set)));
        renderQuestion();
        if (how === "solved") document.getElementById("msg").textContent = `${PRAISE[4]} ${document.getElementById("msg").textContent}`; // as celebrate() writes it
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const bar = document.querySelector("header").getBoundingClientRect();
        const parts = [...document.querySelectorAll("#progress, #loop, #prompt, #stage > *, #msg, #choices > button, .buttons .btn")];
        if (document.documentElement.scrollWidth > innerWidth) out.push("sideways scroll");
        parts.forEach((e, i) => {
          const r = e.getBoundingClientRect(), tag = `${q.type} ${q.race || (q.opts || [""])[0]} ${how} ${e.id || e.className}`;
          if (arrows.some((a) => hit(a, r)) || hit(bar, r) || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.left < -1) out.push(tag);
          if (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44)) out.push(`${tag} small`);
          if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push(`${tag} spills`);
          for (const o of parts.slice(i + 1)) if (hit(r, o.getBoundingClientRect())) out.push(`${tag} over ${o.id || o.className}`);
        });
      }
      return [...new Set(out)];
    });
    expect(problems).toEqual([]);
  });
}
