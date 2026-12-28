// Sign Spotters: Easy | Medium | Hard, and the Hard road trip: two things at once, which light is next, which road to take.
// Golden rules R1-R5 (one retry, then lock), C1, C4, C5, C9, A3.
const { test, expect } = require("@playwright/test");
const { openApp, clipExists, toggleSettings, skipIntro } = require("../helpers");
const TAP_GAP = 400;

const chip = (page, v) => page.locator(`.chip[data-group="level"][data-val="${v}"]`);
const answer = (page, v) => page.locator(`#choices button[data-value="${v}"]`);
const said = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));

/** One question on Hard. two: index in TWO. */
async function ask(page, q) {
  await page.evaluate((q) => {
    stopAudio(); level = "hard";
    deck = [q.two === undefined ? q : driveStop("two", TWO[q.two])];
    states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0;
  }, q);
}
const BUS = { two: 6 }, BIRD = { two: 3 };
const FORK = { type: "fork", arrow: false, way: "right" }, ARROW = { type: "fork", arrow: true, way: "left" };
const NEXT = { type: "next", light: "green" };

test("levels: today's game until a grown-up chooses, then remembered", async ({ page }) => {
  await openApp(page, "sign-spotters", { seed: 5 });
  expect(await page.evaluate(() => level)).toBe("medium");
  await toggleSettings(page);
  for (const v of ["easy", "hard"]) {
    await chip(page, v).click();
    await expect(chip(page, v)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#levelNote")).toHaveText(await page.evaluate((v) => LEVEL_NOTES[v], v));
  }
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("hard");
  await page.evaluate(() => { localStorage.removeItem("ll.level.sign-spotters"); localStorage.setItem("ll.level", "easy"); });
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("easy");
});

test("every level makes sound questions, and the road trip gets harder as it goes", async ({ page }) => {
  await openApp(page, "sign-spotters", { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [], n = { easy: 2, medium: 3, hard: 4 }, kinds = new Set();
    for (const l of ["easy", "medium", "hard"]) for (const m of ["find", "trip", "both"]) for (const size of [3, 5, 10]) for (let r = 0; r < 40; r++) {
      level = l; mode = m; roundSize = size; newGame();
      if (deck.length !== size) out.push(`${l} ${m}: ${deck.length} questions`);
      const order = (a, list) => a.some((x, i) => i && list.indexOf(x) < list.indexOf(a[i - 1]));
      if (size < 10 && l === "medium" && order(deck.filter((q) => q.type === "trip").map((q) => q.ev), TRIP)) out.push("medium trip not in order");
      if (order(deck.filter((q) => q.type === "two").map((q) => q.ev), TWO)) out.push("two at once not in order");
      deck.forEach((q, i) => {
        kinds.add(`${l} ${q.type}`); index = i; renderQuestion();
        const values = [...document.querySelectorAll("#choices button")].map((b) => b.dataset.value);
        if (values.filter((v) => v === answerOf(q)).length !== 1 || new Set(values).size !== values.length) out.push(`${l} ${q.type}: ${values} for ${answerOf(q)}`);
        if (q.type !== "find") return;
        if (values.length !== n[l]) out.push(`${l}: ${values.length} signs`);
        const same = q.choices.filter((s) => s.shape === q.sign.shape).length - 1, twins = SIGNS.filter((s) => s.shape === q.sign.shape).length > 1;
        if (same !== (l === "hard" && twins ? 1 : 0)) out.push(`${l} ${q.sign.k}: ${same} of the same shape`);
      });
    }
    return { out: [...new Set(out)].slice(0, 10), kinds: [...kinds].sort() };
  });
  expect(problems.out).toEqual([]);
  expect(problems.kinds).toEqual(["easy find", "easy trip", "hard find", "hard fork", "hard next", "hard two", "medium find", "medium trip"]);
});

// Safety: the light or the sign never beats something in the way; a bird or a balloon changes nothing.
test("two at once: the car does the safest of the two", async ({ page }) => {
  await openApp(page, "sign-spotters", { seed: 5 });
  const rows = await page.evaluate(() => TWO.map((t) => ({ ...t, alone: TRIP.find((e) => (t.light ? e.light === t.light : e.sign === t.sign)).act })));
  const needs = { bird: "go", balloon: "go", snow: "slow", teddy: "stop", bus: "stop", ambulance: "stop" };
  const safe = ["stop", "slow", "go"];
  for (const r of rows) expect(r.act, `${r.light || r.sign} + ${r.thing}`).toBe(safe[Math.min(safe.indexOf(r.alone), safe.indexOf(needs[r.thing]))]);
  expect(new Set(rows.map((r) => r.act))).toEqual(new Set(safe));
});

test("two at once: a miss says why, right says why and what to do", async ({ page }) => {
  await openApp(page, "sign-spotters", { seed: 5 });
  await ask(page, BUS);
  await expect(page.locator("#prompt")).toHaveText("Green light! And a school bus with red lights flashing!");
  await answer(page, "go").click();
  await expect.poll(() => said(page)).toEqual(["look-again", "why-bus", "light-green", "also-bus", "what-do"]);
  await page.waitForTimeout(TAP_GAP);
  await answer(page, "stop").click();
  await expect(page.locator("#car")).toHaveClass("stopped");
  await expect(page.locator("#msg")).toContainText("Red lights on the bus mean children are getting on or off. Stop!");
  await ask(page, BIRD);
  await answer(page, "go").click();
  await expect(page.locator("#car")).toHaveClass("gone");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("the road splits: tap the open road; two misses lock it and show the way", async ({ page }) => {
  await openApp(page, "sign-spotters", { seed: 5 });
  await ask(page, FORK);
  await expect(answer(page, "left")).toHaveAttribute("aria-label", "left road, do not enter sign");
  await answer(page, "left").click();
  await answer(page, "ahead").click(); // too soon: one burst of taps counts once
  expect(await page.evaluate(() => states[0].tries)).toBe(1);
  await expect.poll(() => said(page)).toEqual(["look-again", "why-do-not-enter", "which-way"]);
  await page.waitForTimeout(TAP_GAP);
  await answer(page, "ahead").click();
  await expect(answer(page, "right")).toHaveClass(/answer/);
  await expect.poll(async () => (await said(page)).slice(-2)).toEqual(["here-it-is", "road-open"]);
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect(page.locator("#topcar")).toHaveClass(""); // the car didn't get there
});

test("the road splits: the arrow shows the way, and the car drives there", async ({ page }) => {
  await openApp(page, "sign-spotters", { seed: 5 });
  await ask(page, ARROW);
  await expect(page.locator(".arrowsign")).toHaveAttribute("aria-label", "arrow sign: left");
  await answer(page, "right").click();
  await expect(page.locator("#msg")).toHaveText("Let's look again! The car goes the way the arrow points.");
  await page.waitForTimeout(TAP_GAP);
  await answer(page, "left").click();
  await expect(page.locator("#topcar")).toHaveClass("left");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("what light comes next: green, yellow, red, green", async ({ page }) => {
  await openApp(page, "sign-spotters", { seed: 5 });
  for (const [light, next] of [["green", "yellow"], ["yellow", "red"], ["red", "green"]]) {
    await ask(page, { ...NEXT, light });
    await answer(page, next).click();
    await expect(page.locator("#stars")).toHaveText("⭐ 1");
  }
  await expect(page.locator("#msg")).toContainText("Green, then yellow, then red, then green again!");
});

test("the new questions work with the keyboard, and Help me points at the answer", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, "sign-spotters", { seed: 5 });
  await ask(page, ARROW);
  await page.locator("#hintBtn").click();
  await expect(answer(page, "left")).toHaveClass(/hint/);
  await page.locator("#hintBtn").blur();
  await page.keyboard.press("ArrowDown");
  await expect(answer(page, "left")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await ask(page, BUS);
  await page.keyboard.press("s");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("the new words exist in both voices", async ({ page }) => {
  await openApp(page, "sign-spotters", { seed: 5 });
  const names = await page.evaluate(() => [...Object.keys(WHY).map((k) => `why-${k}`), ...THINGS.flatMap((t) => [`also-${t.k}`, `why-${t.k}`]),
    "thats-the", "which-way", "arrow-way", "road-open", "follow-arrow", "what-light", "lights-in-order"]);
  for (const c of names) for (const v of ["audio", "audio-m"]) expect(clipExists(`/apps/sign-spotters/${v}/${c}.wav`), `${v}/${c}`).toBe(true);
});

for (const [w, h] of [[320, 568], [360, 640], [568, 320], [768, 1024]]) {
  test(`every kind of question fits ${w}×${h}, big enough to tap, nothing on top of anything`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openApp(page, "sign-spotters", { seed: 5 });
    const four = await page.evaluate(() => { level = "hard"; return findQuestion(SIGNS[5]); });
    for (const q of [BUS, { two: 4 }, FORK, ARROW, NEXT, four]) for (const locked of [false, true]) {
      await ask(page, q);
      if (locked) await page.evaluate(() => { states[0].solved = true; renderQuestion(); });
      const bad = await page.evaluate(() => {
        const out = [], seen = [...document.querySelectorAll("#road, #choices button, .arrowsign, #prompt, #msg, .buttons .btn, .arrow")].map((e) => [e.id || e.className, e.getBoundingClientRect(), e.tagName]);
        for (const [k, r, tag] of seen) {
          if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5) out.push(`${k} off screen`);
          if (tag === "BUTTON" && (r.width < 43.5 || r.height < 43.5)) out.push(`${k} ${r.width}×${r.height}`);
        }
        const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        seen.forEach(([k, a], i) => seen.slice(i + 1).forEach(([m, b]) => { if (hit(a, b)) out.push(`${k} × ${m}`); }));
        return out;
      });
      expect(bad, JSON.stringify(q)).toEqual([]);
    }
  });
}
