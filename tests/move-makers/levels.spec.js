// Move Makers: Easy | Medium | Hard. Hard shows a dance of four moves, one of them twice, to remember and dance back.
// Golden rules R1-R8, C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp } = require("../helpers");
const { TAP_GAP, chip, said, clear, remembered, voices, fits } = require("../levels-kit");
const APP = "move-makers";

async function ask(page, ...qs) {
  await page.evaluate((qs) => { stopAudio(); level = "hard"; deck = qs.map((q) => buildQuestion({ kids: [0, 1], ...q })); states = deck.map(freshState); index = 0; ready = true; renderQuestion(); window.__clips.length = 0; }, qs);
}
const card = (page, k) => page.locator(`#choices .move[data-k="${k}"]`);
const COPY = { type: "copy", steps: ["stomp", "flap", "stomp", "curl"], tray: ["curl", "stomp", "tiptoe", "flap"] };

remembered(APP, { first: "easy", only: ["copy"], mix: "mix", note: "Watch a dance" });
voices(APP, ["watch", "watch-again", "first-move", "next-move"]);

test("every dance has four moves, one of them twice and never side by side", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [];
    level = "hard"; mode = "copy";
    for (let n = 0; n < 60; n++) for (const q of makeDeck(6)) {
      if (q.steps.length !== 4 || new Set(q.steps).size !== 3 || q.steps.some((k, i) => k === q.steps[i + 1])) out.push(`steps ${q.steps}`);
      if (new Set(q.tray).size !== 4 || q.steps.some((k) => !q.tray.includes(k))) out.push(`tray ${q.tray}`);
    }
    mode = "mix";
    if (makeDeck(4).map((q) => q.type).join() !== LEVELS.hard.all.join()) out.push("mix");
    return [...new Set(out)].slice(0, 5);
  });
  expect(problems).toEqual([]);
});

test("the dance is shown and said, then the child asks for each move in order", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, COPY);
  await page.evaluate(() => { window.__shown = []; const real = showStep; showStep = (i) => { window.__shown.push(i); real(i); }; });
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["watch", "call-stomp", "call-flap", "call-stomp", "call-curl", "first-move"]);
  expect(await page.evaluate(() => window.__shown)).toEqual([-1, 0, 1, 2, 3, 4]);
  await expect(page.locator("#row .slot.lit")).toHaveCount(0);
  await expect(page.locator("#row .slot.full")).toHaveCount(0); // the row never gives it away
  for (const k of COPY.steps) { await card(page, k).click(); await page.waitForTimeout(TAP_GAP); }
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#row .slot.full")).toHaveCount(4);
  await expect(page.locator("#goBtn")).toBeVisible();
});

test("a miss shows the dance again and keeps the row; the second one locks, fills the row, and it can still be danced", async ({ page }) => {
  await openApp(page, APP, { seed: 5 });
  await ask(page, COPY);
  await card(page, "stomp").click();
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await card(page, "curl").dblclick(); // a burst counts once
  expect(await page.evaluate(() => [states[0].tries, states[0].lost, states[0].row.length])).toEqual([1, false, 1]);
  await expect(card(page, "curl")).toHaveClass(/tried/);
  await expect.poll(() => said(page)).toEqual(["try-again", "watch-again", "call-stomp", "call-flap", "call-stomp", "call-curl", "next-move"]);
  await page.waitForTimeout(TAP_GAP);
  await card(page, "tiptoe").click();
  expect(await page.evaluate(() => [states[0].lost, states[0].solved, states[0].row.join()])).toEqual([true, false, COPY.steps.join()]);
  await expect(page.locator("#msg")).toHaveText("Here it is! Your dance is ready!");
  await page.locator("#goBtn").click();
  await expect(page.locator("#stopBtn")).toBeVisible();
});

test("dancing it never turns a missed one into a star", async ({ page }) => {
  await page.clock.install();
  await openApp(page, APP, { seed: 5 });
  await ask(page, COPY);
  await page.evaluate(() => { states[0].tries = 1; choose("curl"); go(); });
  for (let s = 0; s < 240 && (await page.evaluate(() => !!run)); s++) await page.clock.runFor(500);
  expect(await page.evaluate(() => [!!run, states[0].lost, states[0].solved, states[0].danced])).toEqual([false, true, false, true]);
  await expect(page.locator("#goBtn")).toHaveAttribute("aria-label", "Move again");
});

test("Help me glows the next move; digits tap the cards; calm motion holds still poses", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openApp(page, APP, { seed: 5 });
  await ask(page, COPY);
  await page.locator("#hintBtn").click();
  await expect(card(page, "stomp")).toHaveClass(/hint/);
  for (const d of ["2", "4", "2", "1"]) { await page.keyboard.press(d); await page.waitForTimeout(TAP_GAP); }
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#goBtn")).toBeFocused();
});

const put = (st, msg) => async (page) => { await ask(page, COPY); await page.evaluate(([st, msg]) => { Object.assign(states[0], st); renderQuestion(); if (msg) document.getElementById("msg").textContent = msg; }, [st, msg]); };
fits(APP, [
  { name: "copy", set: put({}) },
  { name: "copy-step", set: async (page) => { await put({ row: ["stomp"], tries: 1, wrong: ["curl"] }, "Try again! Watch again!")(page); await page.evaluate(() => showStep(1)); } },
  { name: "copy-lost", set: put({ lost: true, row: COPY.steps }) },
], { parts: ["header", "#prompt", "#picture", "#row", "#msg", "#choices", ".buttons .btn", ".arrow"], targets: "#choices button" });
