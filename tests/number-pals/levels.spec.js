// Number Pals: Easy | Medium | Hard, the Number train, and two groups in Quick look.
// Golden rules R1-R5 (one retry, then lock), C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp, prepare, clipExists, toggleSettings, skipIntro } = require("../helpers");
const TAP_GAP = 400;

const chip = (page, v) => page.locator(`.chip[data-group="level"][data-val="${v}"]`);
const wagon = (page, i) => page.locator(`#stage .wagon[data-i="${i}"]`);
const said = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));
const clear = (page) => page.evaluate(() => { window.__clips.length = 0; });

/** One train question: cars as shown, the right row, and where they differ (or what is missing). */
async function train(page, { cars, right, at, fix, choices = [] }) {
  await page.evaluate((q) => {
    stopAudio();
    deck = [{ type: "train", n: q.right[q.at], thing: THINGS[4], ...q }];
    states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0;
  }, { cars, right, at, fix, choices });
}
const MISSING = { cars: [3, 4, 5, 6, 7], right: [3, 4, 5, 6, 7], at: 2, fix: false, choices: [4, 5, 8] };
const MIXED = { cars: [11, 12, 17, 14, 15], right: [11, 12, 13, 14, 15], at: 2, fix: true };

test("levels: today's 1–10 until a grown-up chooses, then remembered for this game", async ({ page }) => {
  await openApp(page, "number-pals", { seed: 5 });
  expect(await page.evaluate(() => [level, rangeMax])).toEqual(["medium", 10]);
  await toggleSettings(page);
  await expect(chip(page, "medium")).toHaveAttribute("aria-pressed", "true");
  for (const [v, to] of [["easy", 5], ["hard", 20]]) {
    await chip(page, v).click();
    await expect(chip(page, v)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#levelNote")).toContainText(`Numbers to ${to}`);
    expect(await page.evaluate(() => rangeMax)).toBe(to);
  }
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => [level, rangeMax])).toEqual(["hard", 20]);
});

test("levels: the playroom's choice reaches the game; the last choice made is the one that counts", async ({ page }) => {
  await prepare(page);
  await page.goto("/micro-apps/index.html");
  await page.evaluate(() => { localStorage.setItem("ll.level.number-pals", "hard"); document.getElementById("panel").hidden = false; });
  await page.locator('#levels [data-level="easy"]').click();
  await expect(page.locator('#levels [data-level="easy"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#levelSay")).toContainText("Easy");
  await page.goto("/apps/number-pals/index.html");
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("easy");
  await toggleSettings(page);
  await chip(page, "medium").click();
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("medium");
});

test("levels: an odd saved value, or no storage at all, still plays", async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => { try { localStorage.setItem("ll.level", "expert"); } catch (e) {} });
  await page.goto("/apps/number-pals/index.html");
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("medium");
  await page.addInitScript(() => { Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }); });
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => [level, deck.length])).toEqual(["medium", 5]);
});

test("every level makes sound questions, smaller numbers first", async ({ page }) => {
  await openApp(page, "number-pals", { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [];
    for (const l of ["easy", "medium", "hard"]) {
      level = l; rangeMax = LEVELS[l].to;
      for (let i = 0; i < 500; i++) {
        const q = makeQuestion("train"), bad = (w) => out.push(`${l} train ${q.cars}: ${w}`);
        if (q.right.some((x, k) => x < 1 || x > rangeMax || (k && x !== q.right[k - 1] + 1))) bad("not a row");
        if (q.right[q.at] !== q.n) bad("answer");
        if (q.fix !== (l === "hard")) bad("fix");
        const off = q.cars.filter((x, k) => x !== q.right[k]).length;
        if (off !== (q.fix ? 1 : 0) || new Set(q.cars).size !== WAGONS) bad("mixed up");
        if (!q.fix && (q.choices.length !== 3 || !q.choices.includes(q.n))) bad("choices");
        const k = makeQuestion("quick");
        if (!!k.pair !== (l === "hard")) out.push(`${l}: pair`);
        if (k.pair && (k.pair[0] + k.pair[1] !== k.n || k.spots.length !== k.n)) out.push(`pair ${k.pair}`);
        if (k.choices.length !== 3 || !k.choices.includes(k.n)) out.push(`${l}: quick choices ${k.choices}`);
        if (l === "easy" && k.n > 4) out.push("easy: more than 4 at a glance");
      }
      for (const m of ["how", "train", "mix"]) {
        mode = m;
        const big = makeRound().map(biggest);
        if (big.join() !== [...big].sort((a, b) => a - b).join()) out.push(`${l} ${m}: ${big}`);
      }
    }
    return [...new Set(out)].slice(0, 10);
  });
  expect(problems).toEqual([]);
});

test("train, missing number: a miss says the row up to the space; right says the whole row", async ({ page }) => {
  await openApp(page, "number-pals", { seed: 5 });
  await train(page, MISSING);
  await expect(page.locator("#prompt")).toHaveText("Which number is missing?");
  await expect(wagon(page, 2)).toHaveText("?");
  await page.locator('#choices .choice[data-value="8"]').click();
  await expect.poll(() => said(page)).toEqual(["count-again", "n-3", "n-4", "which-missing"]);
  await clear(page);
  await page.waitForTimeout(TAP_GAP);
  await page.locator('#choices .choice[data-value="5"]').click();
  await expect(wagon(page, 2)).toHaveText("5");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["n-3", "n-4", "n-5", "n-6", "n-7", "all-aboard"]);
  expect(await page.evaluate(() => states[0].solved)).toBe(true);
});

test("train, mixed-up wagon: the wagons are the answers; one retry, then it locks and shows the number", async ({ page }) => {
  await openApp(page, "number-pals", { seed: 5 });
  await train(page, MIXED);
  await expect(page.locator("#prompt")).toHaveText("One wagon is mixed up! Which one?");
  await wagon(page, 0).click();
  await expect.poll(() => said(page)).toEqual(["count-again", "n-11", "n-12", "n-17", "n-14", "n-15", "wagon-mixed"]);
  await wagon(page, 0).click({ force: true }); // dimmed: counts for nothing
  expect(await page.evaluate(() => states[0].tries)).toBe(1);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await wagon(page, 4).click();
  await expect(wagon(page, 2)).toHaveText("13");
  await expect(wagon(page, 2)).toHaveClass(/answer/);
  await expect.poll(() => said(page)).toEqual(["here-it-is", "n-11", "n-12", "n-13", "n-14", "n-15"]);
  expect(await page.evaluate(() => [states[0].lost, states[0].solved])).toEqual([true, false]);
});

test("train, mixed-up wagon: found with the keyboard, and Help me points at it", async ({ page }) => {
  await openApp(page, "number-pals", { seed: 5 });
  await train(page, MIXED);
  await page.locator("#hintBtn").click();
  await expect(wagon(page, 2)).toHaveClass(/hint/);
  await wagon(page, 2).focus();
  await page.keyboard.press("Enter");
  await expect(wagon(page, 2)).toHaveText("13");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#next")).toBeFocused();
});

test("quick look on Hard: two groups, how many altogether, and the parts said back", async ({ page }) => {
  await openApp(page, "number-pals", { seed: 5 });
  await page.evaluate(() => {
    stopAudio(); level = "hard"; rangeMax = 20;
    deck = [{ ...makePair(), n: 7, pair: [4, 3], choices: [6, 7, 9] }];
    deck[0].spots = [...DICE[4].map(([x, y]) => [25 + (x - 50) * 0.55, y]), ...DICE[3].map(([x, y]) => [75 + (x - 50) * 0.55, y])];
    states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0;
  });
  await expect(page.locator("#prompt")).toHaveText("How many altogether?");
  await page.locator('#choices .choice[data-value="7"]').click();
  await expect(page.locator("#prompt")).toHaveText("4 and 3 make 7!");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["n-4", "and", "n-3", "make", "n-7"]);
});

test("the new words exist in both voices", async () => {
  for (const c of ["which-missing", "wagon-mixed", "all-aboard", "altogether"])
    for (const v of ["audio", "audio-m"]) expect(clipExists(`/apps/number-pals/${v}/${c}.wav`), `${v}/${c}`).toBe(true);
});

for (const [w, h] of [[320, 568], [360, 640], [568, 320], [768, 1024]]) {
  test(`train and two groups fit ${w}×${h}, wagons big enough to tap`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openApp(page, "number-pals", { seed: 5 });
    for (const q of [MISSING, MIXED]) {
      await train(page, q);
      const bad = await page.evaluate(() => {
        const out = [], seen = [...document.querySelectorAll("#stage .wagon, #choices .choice, #prompt, #msg, .buttons .btn, .arrow")].map((e) => [e.id || e.className, e.getBoundingClientRect()]);
        for (const [k, r] of seen) {
          if (r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5) out.push(`${k} off screen`);
          if (/wagon/.test(k) && r.width < 44) out.push(`wagon ${r.width}`);
        }
        const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        seen.forEach(([k, a], i) => seen.slice(i + 1).forEach(([m, b]) => { if (hit(a, b)) out.push(`${k} × ${m}`); }));
        return out;
      });
      expect(bad, JSON.stringify(q.cars)).toEqual([]);
    }
  });
}
