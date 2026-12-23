// Healthy Heroes: Easy | Medium | Hard. Hard finds the missing step, fixes a mix-up and plans a whole day.
// Golden rules R1-R8, C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp } = require("../helpers");
const { TAP_GAP, said, clear, remembered, voices, fits } = require("../levels-kit");
const APP = "healthy-heroes";

async function ask(page, ...qs) {
  await page.evaluate((qs) => { stopAudio(); deck = qs; states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0; }, qs);
}
const card = (page, k) => page.locator(`#choices .card[data-k="${k}"]`);
const MISSING = { type: "missing", routine: "hands", missing: "scrub", choices: ["paste", "scrub", "soap"] };
const MIXED = { type: "mixed", routine: "hands", at: 2 };
const DAY = { type: "ready", routine: "day", cards: ["supper", "sleep", "play", "wake", "breakfast"] };

remembered(APP, { first: "medium", only: ["missing", "mixed"], note: "missing step" });
voices(APP, ["missing", "mixed", "did-that", "in-order", "r-day", "d-day", "s-wake", "s-breakfast", "s-play", "s-supper"]);

test("every level makes sound questions", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [];
    for (const l of ["easy", "medium", "hard"]) {
      level = l; mode = "all"; roundSize = 10;
      const kinds = new Set();
      for (let n = 0; n < 60; n++) for (const q of makeRound()) {
        kinds.add(q.type);
        const st = freshState(q), r = q.routine && routineOf(q);
        if (r && r.k === "day" && l !== "hard") out.push(`${l}: a whole day`);
        if (q.type === "ready") {
          const left = stepsLeft(q, st).length;
          if (left !== (l === "easy" ? 3 : r.steps.length)) out.push(`${l} ${r.k}: ${left} to do`);
          if (r.steps.slice(0, st.done.length).join() !== st.done.join()) out.push("given: not the first steps");
        }
        if (q.type === "gear" && q.choices.length !== (l === "easy" ? 2 : 3)) out.push(`${l}: ${q.choices.length} gear`);
        if (q.type === "missing") {
          if (new Set(q.choices).size !== 3 || q.choices[answerOf(q)] !== q.missing || !r.steps.includes(q.missing) || r.free) out.push(`missing ${q.routine}: ${q.choices}`);
          for (const c of q.choices) if (!r.steps.includes(c) && !STRANGERS[r.k].includes(c)) out.push(`stranger ${c}`);
        }
        if (q.type === "mixed") {
          const row = mixedRow(q), off = row.map((s, i) => (s !== r.steps[i] ? i : -1)).filter((i) => i >= 0);
          if (r.free || off.join() !== `${q.at},${q.at + 1}`) out.push(`mixed ${r.k}: ${off}`);
        }
      }
      if ([...kinds].sort().join() !== [...LEVELS[l].all].sort().join()) out.push(`${l}: ${[...kinds]}`);
    }
    return [...new Set(out)].slice(0, 10);
  });
  expect(problems).toEqual([]);
});

test("easy: the first steps are done already, three are left", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, { type: "ready", routine: "teeth", cards: ["tidy", "spit", "paste", "brush"], given: ["paste"] });
  await expect(page.locator("#steps .step.on")).toHaveCount(1);
  await expect(page.locator("#msg")).toHaveText("What comes next?");
  for (const k of ["brush", "spit", "tidy"]) { await card(page, k).click(); await page.waitForTimeout(TAP_GAP); }
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("a whole day: morning to night, in order", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, DAY);
  await expect(page.locator("#prompt")).toHaveText("Plan your day!");
  await card(page, "supper").click();
  await expect(card(page, "supper")).toHaveClass(/wobble/);
  for (const k of ["wake", "breakfast", "play", "supper", "sleep"]) { await page.waitForTimeout(TAP_GAP); await card(page, k).click(); }
  await expect(page.locator("#msg")).toContainText("What a good day! Good night!");
});

test("what's missing: a miss says the steps around the gap; the second miss locks and fills it", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, MISSING, MISSING);
  await expect(page.locator("#msg")).toHaveText("One step is missing! Which one?");
  await expect(page.locator("#steps .step.now")).toHaveText("?");
  await card(page, "soap").dblclick(); // a burst counts once
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await expect(page.locator("#msg")).toHaveText("Try again! We did that already.");
  await expect.poll(() => said(page)).toEqual(["try-again", "did-that", "s-soap", "s-rinse"]);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "paste").click();
  await expect(card(page, "scrub")).toHaveClass(/answer/);
  await expect(page.locator("#steps .step.answer")).toHaveAttribute("aria-label", "Scrub your hands.");
  await expect(page.locator("#msg")).toHaveText("Here it is! Scrub your hands.");
  await expect.poll(() => said(page)).toEqual(["here-it-is", "s-scrub"]);
  await page.locator("#next").click();
  await card(page, "scrub").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("fix the mix-up: either of the two is right, and the row puts itself in order", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, MIXED, MIXED, MIXED);
  const row = () => page.locator("#choices .card").evaluateAll((cs) => cs.map((c) => c.dataset.k));
  expect(await row()).toEqual(["wet", "soap", "rinse", "scrub", "dry"]);
  await card(page, "wet").click();
  await expect(card(page, "wet")).toHaveClass(/tried/);
  await expect.poll(() => said(page)).toEqual(["try-again", "s-wet", "s-soap", "s-rinse", "s-scrub"]);
  await page.waitForTimeout(TAP_GAP);
  await card(page, "rinse").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  expect(await row()).toEqual(["wet", "soap", "scrub", "rinse", "dry"]);
  await expect(page.locator("#choices .done")).toHaveCount(2);
  await expect(page.locator("#msg")).toContainText("Now the steps are in order!");
  await page.locator("#next").click();
  await card(page, "scrub").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
  await page.locator("#next").click();
  for (const k of ["dry", "wet"]) { await page.waitForTimeout(TAP_GAP); await card(page, k).click(); }
  await expect(page.locator("#choices .answer")).toHaveCount(2);
  await expect.poll(async () => (await said(page)).slice(-6)).toEqual(["here-it-is", "s-wet", "s-soap", "s-scrub", "s-rinse", "s-dry"]);
});

test("Help me: the steps around the gap, or the mixed-up row; keys work too", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, APP, { seed: 5 });
  await ask(page, MISSING, MIXED);
  await page.locator("#hintBtn").click();
  await expect(card(page, "scrub")).toHaveClass(/hint/);
  await page.keyboard.press("2");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  await page.locator("#hintBtn").click();
  await expect(page.locator("#choices .hint")).toHaveCount(2);
  await card(page, "wet").focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

const put = (q, st = {}, msg) => async (page) => { await ask(page, q); await page.evaluate(([st, msg]) => { Object.assign(states[0], st); renderQuestion(); if (msg) document.getElementById("msg").textContent = msg; }, [st, msg]); };
fits(APP, [
  { name: "missing", set: put(MISSING, { tries: 1, wrong: [2] }, "Try again! We did that already.") },
  { name: "missing-lost", set: put({ type: "missing", routine: "teeth", missing: "paste", choices: ["soap", "paste", "brush"] }, { lost: true }) },
  { name: "mixed", set: put(MIXED) },
  { name: "mixed-done", set: put({ ...MIXED, routine: "day", at: 3 }, { solved: true }) },
  { name: "day", set: put(DAY) },
  { name: "day-done", set: put(DAY, { solved: true }) },
]);
