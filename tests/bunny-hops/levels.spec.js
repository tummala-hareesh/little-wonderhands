// Bunny Hops: Easy | Medium | Hard, the repeat box, the strawberry on the way, and why a run missed.
// Golden rules R1-R5 (one retry, then lock), C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp, clipExists, toggleSettings, skipIntro } = require("../helpers");
const TAP_GAP = 400;

const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
const dir = (page, d) => page.locator(`#palette .dir[data-dir="${d}"]`);
const card = (page, i) => page.locator(`#prog .card[data-i="${i}"]`);
const go = (page) => page.locator("#goBtn");
const said = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));
const clear = (page) => page.evaluate(() => { window.__clips.length = 0; });
const st = (page) => page.evaluate(() => ({ ...states[index] }));
async function show(page, q) {
  await page.evaluate((q) => {
    stopAudio(); level = "hard"; deck = [q]; states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0;
  }, q);
}
async function run(page, steps = []) {
  for (const d of steps) await dir(page, d).click({ force: true });
  await clear(page);
  await go(page).click();
  await page.waitForFunction(() => !running);
}
const LOOP = { type: "loop", size: 5, start: [0, 4], goal: [2, 2], trees: [], times: 2, path: ["right", "up"] };
const MEND = { type: "fix", size: 5, start: [0, 4], goal: [4, 2], trees: [], times: 2, path: ["right", "right", "up"], prog: ["right", "right", "down"], mixAt: 2 };
const BERRY = { type: "hop", size: 5, start: [0, 4], goal: [2, 4], berry: [1, 3], trees: [], path: ["up", "right", "right", "down"] };

test("levels: Easy until a grown-up chooses, then remembered; Do it again is only offered on Hard", async ({ page }) => {
  await openApp(page, "bunny-hops", { seed: 5 });
  expect(await page.evaluate(() => level)).toBe("easy");
  await toggleSettings(page);
  await expect(chip(page, "level", "easy")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "mode", "loop")).toBeHidden();
  await chip(page, "level", "hard").click();
  await expect(page.locator("#levelNote")).toContainText("strawberry");
  await chip(page, "mode", "loop").click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "loop"))).toBe(true);
  await chip(page, "level", "medium").click();
  await expect(chip(page, "mode", "loop")).toBeHidden();
  await expect(chip(page, "mode", "both")).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => deck.some((q) => q.times || q.berry))).toBe(false);
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("medium");
});

test("Hard puzzles are fair: the box works, one arrow mends it, the strawberry is a real detour; easier first", async ({ page }) => {
  await openApp(page, "bunny-hops", { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [], key = (p) => p.join(","), L = LEVELS.hard;
    // A second, separate count of the fewest hops.
    const far = (q, a, b) => {
      const seen = new Map([[key(a), 0]]), todo = [a];
      while (todo.length) {
        const [x, y] = todo.shift();
        for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
          const n = [x + dx, y + dy];
          if (Math.min(...n) < 0 || Math.max(...n) >= q.size || q.trees.some((t) => key(t) === key(n)) || seen.has(key(n))) continue;
          seen.set(key(n), seen.get(key([x, y])) + 1); todo.push(n);
        }
      }
      return seen.get(key(b));
    };
    level = "hard";
    for (let i = 0; i < 600; i++) {
      const q = makeQuestion(["hop", "loop", "fix"][i % 3]), bad = (w) => out.push(`${q.type}: ${w}`);
      if (!simulate(q, q.path).ok) bad("its own path misses");
      const things = [q.start, q.goal, ...(q.berry ? [q.berry] : []), ...q.trees].map(key);
      if (new Set(things).size !== things.length) bad("two things in one place");
      if (q.type === "hop") {
        if (!q.berry) bad("no strawberry");
        if (q.path.length !== far(q, q.start, q.berry) + far(q, q.berry, q.goal)) bad("not the shortest way");
        if (q.path.length < L.steps[0] || q.path.length > L.steps[1]) bad(`${q.path.length} steps`);
        if (simulate({ ...q, berry: null }, q.path).cells.slice(0, -1).some((c) => key(c) === key(q.goal))) bad("goes past the carrot");
      } else {
        if (!(q.times >= 2 && q.times <= 3) || q.path.length > L.loopCards) bad(`${q.path.length} cards ${q.times} times`);
      }
      if (q.type === "fix") {
        const fixes = [];
        q.prog.forEach((_, j) => Object.keys(DIRS).forEach((d) => {
          const p = q.prog.slice(); p[j] = d;
          if (d !== q.prog[j] && simulate(q, p).ok) fixes.push(`${j}:${d}`);
        }));
        if (simulate(q, q.prog).ok || fixes.join() !== `${q.mixAt}:${q.path[q.mixAt]}`) bad(`fixes ${fixes}`);
      }
    }
    for (const l of ["easy", "medium", "hard"]) {
      level = l; mode = "both";
      for (let i = 0; i < 40; i++) {
        const round = makeRound();
        if (LEVELS[l].mix.some((m) => !round.some((q) => q.type === m))) out.push(`${l}: a game is left out`);
        for (const m of LEVELS[l].mix) {
          const hops = round.filter((q) => q.type === m).map((q) => hopsOf(q, q.path).length);
          if (hops.join() !== [...hops].sort((a, b) => a - b).join()) out.push(`${l} ${m}: ${hops}`);
        }
      }
    }
    return [...new Set(out)].slice(0, 10);
  });
  expect(problems).toEqual([]);
});

test("repeat box: Bunny does the cards two times and gets the carrot", async ({ page }) => {
  await openApp(page, "bunny-hops", { seed: 5 });
  await show(page, LOOP);
  await expect(page.locator("#prompt")).toHaveText("Do it 2 times to get to the carrot!");
  await expect(page.locator("#prog .times")).toHaveAttribute("aria-label", "2 times");
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["hop-there", "do-2", "tap-arrows"]);
  await run(page, ["right", "up"]);
  expect((await said(page)).slice(0, 5)).toEqual(["go", "dir-right", "dir-up", "dir-right", "dir-up"]);
  expect(await st(page)).toMatchObject({ solved: true, tries: 0 });
  expect(await page.evaluate(() => bunnyAt)).toEqual([2, 2]);
});

test("repeat box: a miss says why, one retry, then it locks and shows the cards; three cards at most", async ({ page }) => {
  await openApp(page, "bunny-hops", { seed: 5 });
  await show(page, LOOP);
  await run(page, ["left"]);
  await expect(page.locator("#msg")).toHaveText("Try again! Bunny bumped into something. Change that arrow!");
  await expect.poll(async () => (await said(page)).slice(-2)).toEqual(["try-again", "bumped"]);
  expect(await st(page)).toMatchObject({ tries: 1, lost: false });
  await card(page, 0).click();
  for (const d of ["right", "right", "right", "right"]) await dir(page, d).click({ force: true });
  await expect(page.locator("#prog .card")).toHaveCount(3);
  await card(page, 0).click();
  await card(page, 0).click();
  await page.waitForTimeout(TAP_GAP);
  await run(page);
  expect(await st(page)).toMatchObject({ lost: true, solved: false });
  expect(await page.locator("#prog .card").evaluateAll((cs) => cs.map((c) => c.dataset.dir))).toEqual(["right", "up"]);
  await expect(page.locator("#prog")).toHaveClass(/answer/);
});

test("repeat box, one arrow mixed up: found and mended", async ({ page }) => {
  await openApp(page, "bunny-hops", { seed: 5 });
  await show(page, MEND);
  await page.locator("#hintBtn").click();
  await expect(card(page, 2)).toHaveClass(/hint/);
  await card(page, 2).click({ force: true });
  await dir(page, "up").click({ force: true });
  await page.waitForFunction(() => !running);
  expect(await st(page)).toMatchObject({ solved: true, tries: 0 });
  expect(await page.evaluate(() => bunnyAt)).toEqual([4, 2]);
});

test("strawberry: the carrot alone is not enough; the way past the strawberry is", async ({ page }) => {
  await openApp(page, "bunny-hops", { seed: 5 });
  await show(page, BERRY);
  await expect(page.locator("#prompt")).toHaveText("First the strawberry, then the carrot!");
  await expect(page.locator("#board")).toHaveAttribute("aria-label", /Strawberry at column 2, row 4/);
  await run(page, ["right", "right"]);
  await expect(page.locator("#msg")).toHaveText("Try again! Bunny needs the strawberry first!");
  await expect.poll(async () => (await said(page)).slice(-2)).toEqual(["try-again", "get-berry"]);
  await card(page, 0).click();
  await card(page, 0).click();
  await expect(page.locator("#board .berry")).toBeVisible();
  await page.waitForTimeout(TAP_GAP);
  await run(page, ["up", "right", "right", "down"]);
  expect(await st(page)).toMatchObject({ solved: true, tries: 1 });
  await expect(page.locator("#board .berry")).toHaveClass(/got/);
});

test("Help me on Hard always leads to the carrot", async ({ page }) => {
  await openApp(page, "bunny-hops", { seed: 5 });
  for (const q of [LOOP, BERRY]) {
    await show(page, q);
    for (let i = 0; i < q.path.length; i++) {
      await page.locator("#hintBtn").click();
      await page.locator("#palette .dir.hint").click({ force: true });
    }
    await page.locator("#hintBtn").click();
    await expect(go(page)).toHaveClass(/hint/);
    await run(page);
    expect(await st(page), q.type).toMatchObject({ solved: true });
  }
});

test("Hard with the keyboard: arrow keys fill the box, g runs it", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, "bunny-hops", { seed: 5 });
  await show(page, LOOP);
  for (const k of ["ArrowRight", "ArrowDown", "Backspace", "ArrowUp", "g"]) await page.keyboard.press(k);
  await page.waitForFunction(() => !running);
  expect(await st(page)).toMatchObject({ solved: true, prog: ["right", "up"] });
});

test("the new words exist in both voices", async () => {
  for (const c of ["berry-first", "do-2", "do-3", "bumped", "not-there", "get-berry", "watch-path"])
    for (const v of ["audio", "audio-m"]) expect(clipExists(`/apps/bunny-hops/${v}/${c}.wav`), `${v}/${c}`).toBe(true);
});

for (const [w, h] of [[320, 568], [360, 640], [568, 320], [768, 1024]]) {
  test(`Hard fits ${w}×${h}: a full box, a full path, and the longest message`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    await openApp(page, "bunny-hops", { seed: 5 });
    for (const [q, n] of [[{ ...LOOP, times: 3 }, 3], [MEND, 0], [BERRY, 8]]) {
      await show(page, q);
      const bad = await page.evaluate((n) => {
        if (n) { states[0].prog = Array(n).fill("up"); renderQuestion(); }
        document.getElementById("msg").textContent = `Try again! ${PHRASES.bumped}`;
        sizeBoard();
        const out = [], hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        const seen = [...document.querySelectorAll("#prompt, #board, #prog, #palette button, .buttons .btn, #msg, .arrow")].map((e) => [e.id || e.className, e.getBoundingClientRect(), e.tagName]);
        for (const [k, r, tag] of seen) {
          if (r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5) out.push(`${k} off screen`);
          if (tag === "BUTTON" && (r.width < 44 || r.height < 44)) out.push(`${k} small`);
        }
        seen.forEach(([k, a], i) => seen.slice(i + 1).forEach(([m, b]) => { if (hit(a, b)) out.push(`${k} × ${m}`); }));
        if (document.getElementById("board").offsetWidth < 110) out.push("board too small to see");
        return out;
      }, n);
      expect(bad, q.type + (q.berry ? " berry" : "")).toEqual([]);
    }
  });
}
