// Measure Mates: Easy | Medium | Hard, measuring with blocks end to end, and with a string.
// Golden rules R1-R5 (one retry, then lock), C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp, clipExists, toggleSettings, skipIntro } = require("../helpers");
const TAP_GAP = 400;

const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
const choice = (page, v) => page.locator(`#stage .choice[data-value="${v}"]`);
const pile = (page) => page.locator("#stage .pile");
const said = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));
const clear = (page) => page.evaluate(() => { window.__clips.length = 0; });
async function show(page, q, laid = 0) {
  await page.evaluate(([q, laid]) => {
    stopAudio(); level = "hard"; deck = [q]; states = deck.map(freshState); states[0].laid = laid; index = 0; renderQuestion(); window.__clips.length = 0;
  }, [q, laid]);
}
const BLOCKS = { type: "blocks", items: [{ k: "snake", v: 4, col: "red" }], choices: [3, 4, 5], answer: 4 };
const STRING = { type: "string", cmp: "longer", items: [{ k: "pencil", v: 5, col: "red" }, { k: "pencil", v: 7, col: "blue" }], answer: 1 };
const count = (n) => Array.from({ length: n }, (_, i) => `n-${i + 1}`);

test("levels: Easy until a grown-up chooses, then remembered; blocks and string are only offered on Hard", async ({ page }) => {
  await openApp(page, "measure-mates", { seed: 5 });
  expect(await page.evaluate(() => level)).toBe("easy");
  await toggleSettings(page);
  for (const m of ["blocks", "string"]) await expect(chip(page, "mode", m)).toBeHidden();
  await chip(page, "level", "hard").click();
  await expect(page.locator("#levelNote")).toContainText("blocks");
  for (const m of ["blocks", "string"]) {
    await chip(page, "mode", m).click();
    expect(await page.evaluate(() => [...new Set(deck.map((q) => q.type))])).toEqual([m]);
  }
  await chip(page, "level", "medium").click();
  await expect(chip(page, "mode", "all")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "mode", "string")).toBeHidden();
  expect(await page.evaluate(() => deck.some((q) => HARD_ONLY.includes(q.type)))).toBe(false);
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("medium");
});

test("Hard rounds are sound, always have both new games, and go from plainer to harder", async ({ page }) => {
  await openApp(page, "measure-mates", { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [];
    for (const l of ["easy", "medium", "hard"]) for (const size of [3, 6, 9]) for (let i = 0; i < 80; i++) {
      level = l; mode = "all";
      const d = makeDeck(size);
      if (d.length !== size) out.push(`${d.length} of ${size}`);
      for (const m of HARD_ONLY) if (d.some((q) => q.type === m) !== (l === "hard")) out.push(`${l}/${size}: ${m}`);
      for (const t of new Set(d.map((q) => q.type))) {
        const c = d.filter((q) => q.type === t).map(closeness);
        if (c.some((x, k) => k && x < c[k - 1])) out.push(`${l} ${t}: not easier first`);
      }
      for (const q of d) {
        const vs = q.items.map((x) => x.v);
        if (q.type === "blocks") {
          if (q.answer !== vs[0] || new Set(q.choices).size !== 3 || !q.choices.includes(q.answer) || Math.min(...q.choices) < 1 || Math.max(...q.choices) > MAX_TILES) out.push(`blocks ${q.choices} for ${vs}`);
        }
        if (q.type === "string") {
          const want = q.cmp === "longer" ? Math.max(...vs) : Math.min(...vs);
          if (vs[q.answer] !== want || Math.abs(vs[0] - vs[1]) < STRING_GAP || Math.max(...vs) > STRING_MAX || q.items[0].col === q.items[1].col) out.push(`string ${q.cmp} ${vs}`);
        }
      }
    }
    return [...new Set(out)].slice(0, 10);
  });
  expect(problems).toEqual([]);
});

test("blocks: lay them end to end, each one counted, then say how many", async ({ page }) => {
  await openApp(page, "measure-mates", { seed: 5 });
  await show(page, BLOCKS);
  await expect(page.locator("#prompt")).toHaveText("Measure it with blocks!");
  await expect(page.locator("#stage .choice")).toHaveCount(0);
  for (let i = 1; i <= 4; i++) {
    await clear(page);
    await pile(page).click();
    await expect(page.locator(".brick")).toHaveCount(i);
    await expect.poll(() => said(page)).toEqual(i < 4 ? [`n-${i}`] : ["n-4", "how-many-blocks"]);
    await page.waitForTimeout(TAP_GAP);
  }
  await expect(pile(page)).toHaveCount(0);
  await expect(page.locator("#prompt")).toHaveText("How many blocks long?");
  // end to end, no gaps, and just as long as the snake
  const [edges, thing] = await page.evaluate(() => [[...document.querySelectorAll(".brick")].map((b) => { const r = b.getBoundingClientRect(); return [r.left, r.right]; }), document.querySelector(".bench .thing").getBoundingClientRect().toJSON()]);
  edges.slice(1).forEach(([l], i) => expect(Math.abs(l - edges[i][1])).toBeLessThan(1));
  const step = edges[0][1] - edges[0][0];
  expect(Math.abs(edges[0][0] - thing.left)).toBeLessThan(step / 3);
  expect(Math.abs(edges[3][1] - thing.right)).toBeLessThan(step / 3);
  await clear(page);
  await choice(page, 4).click();
  await expect(page.locator("#msg")).toContainText("The snake is 4 blocks long!");
  await expect(page.locator(".bench text")).toHaveText(["1", "2", "3", "4"]);
  await expect.poll(async () => (await said(page)).slice(1)).toEqual([...count(4), "n-4", "blocks-long"]);
  expect(await page.evaluate(() => [states[0].solved, states[0].tries])).toEqual([true, 0]);
});

test("blocks: a miss counts them together; the second miss locks and shows the number", async ({ page }) => {
  await openApp(page, "measure-mates", { seed: 5 });
  await show(page, BLOCKS, 4);
  await choice(page, 5).click();
  await expect(page.locator("#msg")).toHaveText("Try again! Let's count the blocks!");
  await expect.poll(() => said(page)).toEqual(["try-again", "count-blocks", ...count(4), "how-many-blocks"]);
  await expect(choice(page, 5)).toHaveClass(/tried/);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await choice(page, 3).click();
  await expect(choice(page, 4)).toHaveClass(/answer/);
  await expect.poll(() => said(page)).toEqual(["here-it-is", ...count(4), "n-4", "blocks-long"]);
  expect(await page.evaluate(() => [states[0].lost, states[0].solved])).toEqual([true, false]);
});

test("string: it is as long as the standing one, then lies next to the other; free to use, a miss shows it", async ({ page }) => {
  await openApp(page, "measure-mates", { seed: 5 });
  await show(page, STRING);
  await expect(page.locator("#prompt")).toHaveText("Which one is longer?");
  await expect(page.locator(".string")).toHaveCount(0);
  await page.locator(".thread").click();
  await expect.poll(() => said(page)).toEqual(["use-string", "string-over"]);
  await expect(page.locator(".string")).toHaveCount(2);
  const lens = await page.evaluate(() => {
    const box = (s) => document.querySelector(s).getBoundingClientRect();
    return { up: box(".stand .string").height, flat: box(".lie .string").width, a: box(".stand .thing").height, b: box(".lie .thing").width };
  });
  expect(Math.abs(lens.up - lens.flat)).toBeLessThan(2);
  expect(lens.flat).toBeLessThan(lens.b);
  expect(await page.evaluate(() => states[0].tries)).toBe(0);
  await clear(page);
  await choice(page, 0).click();
  await expect(page.locator("#msg")).toHaveText("Try again! Look at the string!");
  await expect.poll(() => said(page)).toEqual(["try-again", "use-string", "string-over", "q-longer"]);
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 1).click();
  expect(await page.evaluate(() => [states[0].solved, states[0].tries])).toEqual([true, 1]);
  await expect(page.locator(".thread")).toHaveCount(0);
});

test("Hard with the keyboard: Enter lays the blocks, then a number key answers", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, "measure-mates", { seed: 5 });
  await show(page, BLOCKS);
  await page.keyboard.press("ArrowDown");
  await expect(pile(page)).toBeFocused();
  for (let i = 1; i <= 4; i++) {
    await page.keyboard.press("Enter");
    await expect(page.locator(".brick")).toHaveCount(i);
    await page.waitForTimeout(TAP_GAP);
  }
  await page.keyboard.press("2"); // the second choice: 4
  expect(await page.evaluate(() => states[0].solved)).toBe(true);
});

test("Help me: points at the blocks, then counts them; shows the string", async ({ page }) => {
  await openApp(page, "measure-mates", { seed: 5 });
  await show(page, BLOCKS);
  await page.locator("#hintBtn").click();
  await expect(pile(page)).toHaveClass(/hint/);
  await show(page, BLOCKS, 4);
  await page.locator("#hintBtn").click();
  await expect(choice(page, 4)).toHaveClass(/hint/);
  await expect.poll(() => said(page)).toEqual(["count-blocks", ...count(4), "how-many-blocks"]);
  await show(page, STRING);
  await page.locator("#hintBtn").click();
  await expect.poll(() => said(page)).toEqual(["use-string", "string-over", "q-longer"]);
  await expect(page.locator(".string")).toHaveCount(2);
  expect(await page.evaluate(() => states[0].tries)).toBe(0);
});

test("the new words exist in both voices", async () => {
  for (const c of ["lay-blocks", "how-many-blocks", "count-blocks", "blocks-long", "use-string", "string-over"])
    for (const v of ["audio", "audio-m"]) expect(clipExists(`/apps/measure-mates/${v}/${c}.wav`), `${v}/${c}`).toBe(true);
});

for (const [w, h] of [[320, 568], [360, 640], [568, 320], [768, 1024]]) {
  test(`blocks and string fit ${w}×${h}, before and after the answer`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    await openApp(page, "measure-mates", { seed: 5 });
    const long = { ...BLOCKS, items: [{ ...BLOCKS.items[0], v: 8 }], choices: [7, 8, 9], answer: 8 };
    const wide = { ...STRING, items: [{ ...STRING.items[0], v: 8 }, { ...STRING.items[1], v: 6 }], answer: 0 };
    for (const [q, laid, done] of [[long, 3], [long, 8], [long, 8, true], [wide, 0], [wide, 0, true]]) {
      await show(page, q, laid);
      const bad = await page.evaluate((done) => {
        if (done) { states[0].solved = true; renderQuestion(); document.getElementById("msg").textContent = `${PRAISE[0]} ${answerText(deck[0])}`; }
        const out = [], hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        const seen = [...document.querySelectorAll("#stage .choice, #stage .pile, .bench, #prompt, #msg, .buttons .btn, .arrow")].map((e) => [e.id || e.className, e.getBoundingClientRect(), e.tagName]);
        for (const [k, r, tag] of seen) {
          if (r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5) out.push(`${k} off screen`);
          if (tag === "BUTTON" && (r.width < 44 || r.height < 44)) out.push(`${k} small`);
        }
        seen.forEach(([k, a], i) => seen.slice(i + 1).forEach(([m, b]) => { if (hit(a, b)) out.push(`${k} × ${m}`); }));
        return out;
      }, done);
      expect(bad, `${q.type} ${laid} ${done || ""}`).toEqual([]);
    }
  });
}
