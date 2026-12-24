// Sorting Bears: Easy | Medium | Hard. Medium sorts the same things a second way; Hard has two hoops that overlap and
// "How many more?". Golden rules R1-R7, C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp, clipExists, toggleSettings, fitProblems, skipIntro } = require("../helpers");
const TAP_GAP = 400;

const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
const zone = (page, i) => page.locator(`#choices .zone[data-i="${i}"]`);
const num = (page, n) => page.locator(`#choices .num[data-i="${n - 1}"]`);
const said = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));
const clear = (page) => page.evaluate(() => { window.__clips.length = 0; });

async function ask(page, ...qs) {
  await page.evaluate((qs) => {
    stopAudio();
    const item = (k) => ITEMS.find((t) => t.k === k);
    deck = qs.map((q) => ({ ...q, ...(q.items && { items: q.items.map(item) }), ...(q.cols && { cols: q.cols.map(item) }) }));
    states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0;
  }, qs);
}
const HOOPS = { type: "hoops", hoops: ["red", "food"], bins: [0, 1, 2], items: ["ladybug", "banana", "apple"] };
const MANY = { type: "howmany", cols: ["fish", "apple"], counts: [2, 4] };
const TWICE = { type: "sort", by: "color", bins: ["red", "yellow"], items: ["apple", "ladybug", "banana", "chick"], then: { by: "kind", bins: ["animal", "food"] } };

test("levels: today's game (Medium) until a grown-up chooses, then remembered for this game", async ({ page }) => {
  await openApp(page, "sorting-bears", { seed: 5 });
  expect(await page.evaluate(() => level)).toBe("medium");
  await toggleSettings(page);
  await expect(chip(page, "level", "medium")).toHaveAttribute("aria-pressed", "true");
  for (const v of ["hoops", "howmany"]) await expect(chip(page, "mode", v)).toBeHidden();
  await chip(page, "level", "hard").click();
  await expect(page.locator("#levelNote")).toContainText("Two hoops");
  for (const v of ["hoops", "howmany"]) {
    await chip(page, "mode", v).click();
    expect(await page.evaluate(() => [...new Set(deck.map((q) => q.type))])).toEqual([v]);
  }
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("hard");
  await toggleSettings(page);
  await chip(page, "mode", "hoops").click();
  await chip(page, "level", "easy").click(); // Hard's own game goes away with Hard
  expect(await page.evaluate(() => mode)).toBe("all");
  await expect(chip(page, "mode", "all")).toHaveAttribute("aria-pressed", "true");
});

test("every level makes sound questions", async ({ page }) => {
  await openApp(page, "sorting-bears", { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [];
    for (const l of ["easy", "medium", "hard"]) {
      level = l; mode = "all"; roundSize = 10;
      const kinds = new Set();
      for (let n = 0; n < 80; n++) {
        newGame();
        for (const q of deck) {
          kinds.add(q.type);
          const size = (q.type === "hoops" || q.type === "howmany" || q.type === "chance") ? null : (q.bins || q.cols).length;
          if (size && !q.then && (size < LEVELS[l].bins[0] || size > LEVELS[l].bins[1])) out.push(`${l} ${q.type}: ${size}`);
          if (l === "easy" && q.type === "chance" && (eventOf(q.ev).ans === "might" || facesOf(q).length !== 2)) out.push("easy: a might");
          if (l === "easy" && q.type === "more" && Math.abs(q.counts[0] - q.counts[1]) < 2) out.push("easy: counts too close");
          if (q.then) {
            if (l === "easy") out.push("easy: sorts twice");
            for (const w of [q, q.then]) if (w.bins.length < 2 || q.items.some((t) => !w.bins.includes(t[w.by])) || w.bins.some((b) => !q.items.some((t) => t[w.by] === b))) out.push(`then ${w.by}`);
          }
          if (q.type === "hoops") {
            const at = q.items.map((t) => hoopOf(q, t));
            if (new Set(at).size !== 3 || at.length !== new Set(q.items).size || at.length > HOOP_ITEMS) out.push(`hoops ${q.hoops}: ${at}`);
            if (at.slice(0, 2).includes(1)) out.push("hoops: one hoop each comes first");
            for (const t of q.items) {
              const inA = t.color === q.hoops[0], inB = t.kind === q.hoops[1];
              if ([inA && !inB, inA && inB, !inA && inB].indexOf(true) !== hoopOf(q, t)) out.push(`hoops ${q.hoops}: ${t.k}`);
            }
          }
          if (q.type === "howmany" && (extraOf(q) < 1 || extraOf(q) > 3 || Math.max(...q.counts) > MAX_COUNT || Math.min(...q.counts) < 1)) out.push(`howmany ${q.counts}`);
        }
      }
      if ([...kinds].sort().join() !== [...LEVELS[l].all].sort().join()) out.push(`${l}: ${[...kinds]}`);
    }
    return [...new Set(out)].slice(0, 10);
  });
  expect(problems).toEqual([]);
});

test("sort again: the same things, sorted the other way, then the star", async ({ page }) => {
  await openApp(page, "sorting-bears", { seed: 5 });
  await ask(page, TWICE);
  const bin = (k) => page.locator(`#choices .bin[data-k="${k}"]`);
  for (const k of ["red", "red", "yellow"]) { await bin(k).click(); await page.waitForTimeout(TAP_GAP); }
  await clear(page);
  await bin("yellow").click();
  await expect(page.locator("#prompt")).toHaveText("Sort by what it is!");
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect.poll(() => said(page)).toEqual(["sorted", "sort-again", "sort-kind", "i-apple-one", "where-go"]);
  for (const k of ["food", "animal", "food", "animal"]) { await page.waitForTimeout(TAP_GAP); await bin(k).click(); }
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(bin("animal").locator(".in")).toHaveCount(2);
});

test("two hoops: a miss says why, hoop by hoop, and never locks; the middle takes what is both", async ({ page }) => {
  await openApp(page, "sorting-bears", { seed: 5 });
  await ask(page, HOOPS);
  await expect(page.locator("#prompt")).toHaveText("Two hoops!");
  await expect(zone(page, 1)).toHaveAttribute("aria-label", "Red and food, both hoops, empty");
  await zone(page, 1).click(); // a ladybug is red, but it is not food
  await expect(zone(page, 1)).toHaveClass(/wobble/);
  await expect.poll(() => said(page)).toEqual(["try-again", "i-ladybug-one", "is-red", "not-food"]);
  await page.waitForTimeout(TAP_GAP);
  await zone(page, 2).click();
  expect(await page.evaluate(() => [states[0].lost, states[0].placed])).toEqual([false, 0]);
  await page.waitForTimeout(TAP_GAP);
  await zone(page, 0).click();
  await expect(zone(page, 0)).toHaveAttribute("aria-label", "Only red, 1 thing");
  await page.waitForTimeout(TAP_GAP);
  await zone(page, 2).dblclick(); // a burst places one thing
  expect(await page.evaluate(() => states[0].placed)).toBe(2);
  await page.locator("#hintBtn").click();
  await expect(zone(page, 1)).toHaveClass(/hint/);
  await expect.poll(async () => (await said(page)).slice(-3)).toEqual(["i-apple-one", "is-red", "is-food"]);
  await page.waitForTimeout(TAP_GAP);
  await zone(page, 1).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toContainText("Every one is in its hoop!");
});

test("how many more: a miss marks the extra ones; two misses lock it and say the answer", async ({ page }) => {
  await openApp(page, "sorting-bears", { seed: 5 });
  await ask(page, MANY, MANY);
  await expect(page.locator("#prompt")).toHaveText("How many more apples are there?");
  await expect(page.locator("#stage .cell.extra")).toHaveCount(0);
  await num(page, 1).dblclick();
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await expect(page.locator("#stage .cell.extra")).toHaveCount(2);
  await expect(page.locator("#msg")).toHaveText("Try again! Count the extra ones!");
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await num(page, 3).click();
  await expect(num(page, 2)).toHaveClass(/answer/);
  await expect(page.locator("#msg")).toHaveText("Here it is! 2 more apples!");
  await expect.poll(() => said(page)).toEqual(["here-it-is", "n-2", "more", "i-apple-many"]);
  await page.locator("#next").click();
  await page.locator("#hintBtn").click();
  await expect(page.locator("#stage .cell.extra")).toHaveCount(2);
  await num(page, 2).click({ force: true });
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("keyboard: arrows and Enter, or digits, answer Hard's games", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, "sorting-bears", { seed: 5 });
  await ask(page, HOOPS, MANY);
  await page.keyboard.press("ArrowDown");
  await expect(zone(page, 0)).toBeFocused();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("3");
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("2");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("2");
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

test("the new words exist in both voices", async () => {
  for (const c of ["sort-again", "two-hoops", "in-both", "count-extra", "more", "more-apple", "is-red", "not-animal"])
    for (const v of ["audio", "audio-m"]) expect(clipExists(`/apps/sorting-bears/${v}/${c}.wav`), `${v}/${c}`).toBe(true);
});

for (const [w, h] of [[320, 568], [360, 640], [568, 320], [768, 1024]]) {
  test(`Hard's games fit ${w}×${h}, everything big enough to tap`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    await openApp(page, "sorting-bears", { seed: 5 });
    const out = [];
    for (const q of [{ ...HOOPS, items: ["ladybug", "banana", "apple", "strawberry", "tomato"] }, { ...HOOPS, hoops: ["yellow", "animal"], items: ["banana", "frog", "chick", "lemon", "turtle"] }, { ...MANY, cols: ["strawberry", "sunflower"], counts: [5, 2] }, TWICE]) {
      await ask(page, q);
      for (const how of ["open", "missed", "solved"]) {
        await page.evaluate((how) => {
          const st = states[0], q = deck[0];
          if (how === "missed") { if (q.items) { st.placed = q.items.length - 1; } else st.tries = 1; }
          if (how === "solved") { st.solved = true; if (q.items) st.placed = q.items.length; }
          renderQuestion();
          if (how === "missed") document.getElementById("msg").textContent = q.type === "howmany" ? "Try again! Count the extra ones!" : `Try again! Where does the ${currentItem(q, st).one} go?`;
        }, how);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/sb-${w}-${q.type}-${how}.png` });
        out.push(...(await fitProblems(page, ["header", "#prompt", "#stage > *", "#msg", "#choices", ".buttons", ".arrow"])).map((x) => `${q.type} ${how}: ${x}`));
      }
    }
    expect([...new Set(out)]).toEqual([]);
  });
}
