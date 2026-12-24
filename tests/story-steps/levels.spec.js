// Story Steps: Easy | Medium | Hard, "Why did it happen?", the mixed-up page, and Reading as its own setting.
// Golden rules R1-R5 (one retry, then lock), C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp, clipExists, toggleSettings, skipIntro } = require("../helpers");
const TAP_GAP = 400;

const chip = (page, v) => page.locator(`.chip[data-group="level"][data-val="${v}"]`);
const pic = (page, v) => page.locator(`.pic[data-val="${v}"]`);
const said = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));
const clear = (page) => page.evaluate(() => { window.__clips.length = 0; });
const st = (page) => page.evaluate(() => ({ ...states[index] }));
const lines = (id, list) => list.map((i) => `s-${id}-${i + 1}`);

/** One question of a story on a level, its pages already read. */
async function ask(page, l, id, type, over = {}) {
  await page.evaluate(([l, id, type, over]) => {
    stopAudio();
    level = l; start(id); shelf = false; opened = true;
    index = deck.findIndex((q) => q.type === type);
    Object.assign(deck[index], over);
    states[index].step = deck[index].lead.length;
    tapLock = 0; renderQuestion(); window.__clips.length = 0;
  }, [l, id, type, over]);
}
const MIXED = { opts: [4, 0, 1, 2, 3], moved: 4 };

test.beforeEach(async ({ page }) => { await openApp(page, "story-steps", { seed: 5 }); });

test("levels: starts on Easy (what the game was), then remembers a grown-up's choice", async ({ page }) => {
  expect(await page.evaluate(() => level)).toBe("easy");
  await toggleSettings(page);
  await expect(chip(page, "easy")).toHaveAttribute("aria-pressed", "true");
  for (const [v, note] of [["medium", "4 pictures"], ["hard", "mixed up"]]) {
    await chip(page, v).click();
    await expect(chip(page, v)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#levelNote")).toContainText(note);
  }
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("hard");
});

test("Reading is its own setting: every level reads to the child until a grown-up says otherwise", async ({ page }) => {
  await toggleSettings(page);
  for (const v of ["medium", "hard"]) {
    await chip(page, v).click();
    expect(await page.evaluate(() => mode)).toBe("listen");
  }
  await page.locator('.chip[data-val="read"]').click();
  expect(await page.evaluate(() => [mode, level])).toEqual(["read", "hard"]);
  await chip(page, "easy").click();
  expect(await page.evaluate(() => mode)).toBe("read");
});

test("every level makes sound rounds", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (const [l, kinds] of [["easy", "feel next order"], ["medium", "feel next order"], ["hard", "cause feel mixed next"]]) {
      level = l;
      for (const s of STORIES) for (let i = 0; i < 100; i++) {
        const r = makeRound(s.id), bad = (w) => out.push(`${l} ${s.id}: ${w}`);
        if (r.map((q) => q.type).sort().join(" ") !== kinds) bad(r.map((q) => q.type));
        if (r.flatMap((q) => q.lead).join() !== "0,1,2,3,4") bad("pages");
        for (const q of r) {
          if (new Set(q.opts).size !== q.opts.length) bad("twice the same");
          if (q.type === "order") {
            if (q.opts.length !== LEVELS[l].order || q.opts.join() === q.order.join()) bad(`order ${q.opts}`);
            if ([...q.opts].sort().join() !== q.order.join()) bad("order pictures");
          }
          if (q.type === "cause" && (q.opts.length !== 3 || !q.opts.includes(s.cause.page))) bad("why");
          if (q.type === "mixed") {
            const rest = q.opts.filter((x) => x !== q.moved);
            if (q.opts.length !== 5 || rest.join() !== [...rest].sort().join()) bad(`mixed ${q.opts}`);
            if (Math.abs(q.opts.indexOf(q.moved) - q.moved) < 3) bad(`hard to see ${q.opts}`);
          }
        }
      }
    }
    return [...new Set(out)];
  });
  expect(problems).toEqual([]);
});

test("Medium: four pictures, first, next, next, last; a miss says what was tapped and that something came before", async ({ page }) => {
  await ask(page, "medium", "mitten", "order");
  await expect(page.locator(".pic")).toHaveCount(4);
  await pic(page, 4).click();
  await expect.poll(() => said(page)).toEqual(["s-mitten-5", "try-again", "order-hint"]);
  for (const [v, p] of [[0, "What happened next?"], [2, "What happened next?"], [3, "What happened last?"], [4, "That's the whole story!"]]) {
    await page.waitForTimeout(TAP_GAP);
    await pic(page, v).click();
    await expect(page.locator("#prompt")).toHaveText(p);
  }
  expect(await st(page)).toMatchObject({ solved: true, tries: 1 });
});

test("why: right says the reason", async ({ page }) => {
  await ask(page, "hard", "loon", "cause");
  await expect(page.locator("#prompt")).toHaveText("Why does Leo hear woo?");
  await pic(page, 3).click();
  await expect(page.locator("#prompt")).toHaveText("Because a loon is calling!");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["because-loon"]);
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("why: a miss reads that page, which says so; the second locks and shows the page that tells why", async ({ page }) => {
  await ask(page, "hard", "loon", "cause");
  await pic(page, 1).click();
  await expect.poll(() => said(page)).toEqual(["s-loon-2", "try-again", "cause-loon"]);
  await expect(pic(page, 1)).toHaveClass(/tried/);
  await pic(page, 1).click({ force: true }); // dimmed: counts for nothing
  expect((await st(page)).tries).toBe(1);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await pic(page, 2).click();
  expect(await st(page)).toMatchObject({ lost: true, solved: false });
  await expect(pic(page, 3)).toHaveClass(/answer/);
  await expect(pic(page, 3)).toHaveAttribute("aria-label", /The answer/);
  await expect.poll(() => said(page)).toEqual(["here-it-is", "s-loon-4", "because-loon"]);
});

test("mixed-up page: found, it goes home and the whole story is read in order", async ({ page }) => {
  await ask(page, "hard", "mitten", "mixed", MIXED);
  await expect(page.locator("#prompt")).toHaveText("One page is mixed up! Which one?");
  await expect(page.locator(".pic .n")).toHaveText(["1", "2", "3", "4", "5"]);
  await pic(page, 4).click();
  await expect(page.locator("#prompt")).toHaveText("Now every page is in its place!");
  expect(await page.locator(".pic").evaluateAll((e) => e.map((x) => x.dataset.val).join())).toBe("0,1,2,3,4");
  await expect(pic(page, 4)).toHaveClass(/answer right/);
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["page-home", ...lines("mitten", [0, 1, 2, 3, 4])]);
});

test("mixed-up page: a miss reads the pages as they stand; the second puts the page home", async ({ page }) => {
  await ask(page, "hard", "mitten", "mixed", MIXED);
  await pic(page, 1).click();
  await expect.poll(() => said(page)).toEqual(["try-again", "listen-order", ...lines("mitten", MIXED.opts), "which-mixed"]);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await pic(page, 2).click();
  expect(await st(page)).toMatchObject({ lost: true, solved: false });
  await expect(pic(page, 4)).toHaveAttribute("aria-label", /This page was mixed up/);
  await expect.poll(() => said(page)).toEqual(["here-it-is", ...lines("mitten", [0, 1, 2, 3, 4])]);
});

test("mixed-up page: 💡 points at it, and the keyboard finds it", async ({ page }) => {
  await ask(page, "hard", "mitten", "mixed", MIXED);
  await page.locator("#hintBtn").click();
  await expect(pic(page, 4)).toHaveClass(/hint/);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("ArrowDown");
  await expect(pic(page, 4)).toBeFocused();
  await page.keyboard.press("Enter");
  expect(await st(page)).toMatchObject({ solved: true });
  await expect(page.locator("#next")).toBeFocused();
});

test("a whole story on Hard, played right, earns the shield; one missed comes back in Practise again", async ({ page }) => {
  await page.evaluate(() => { level = "hard"; start("bread"); shelf = false; states.forEach((s) => { s.solved = true; }); index = deck.length; renderQuestion(); });
  await expect(page.locator("#msg")).toHaveText(/^You got 4 of 4! Here is your shield!/);
  await page.evaluate(() => { states[3].solved = false; states[3].lost = true; renderQuestion(); });
  await page.locator("#practise").click();
  expect(await page.evaluate(() => [deck.length, deck[0].type, deck[0].lead.join()])).toEqual([1, "mixed", "0,1,2,3,4"]);
});

test("the new words exist in both voices", async () => {
  const names = ["order-hint", "which-mixed", "listen-order", "page-home", ...["mitten", "puddle", "loon", "seesaw", "bread"].flatMap((s) => [`cause-${s}`, `because-${s}`])];
  for (const c of names) for (const v of ["audio", "audio-m"]) expect(clipExists(`/apps/story-steps/${v}/${c}.wav`), `${v}/${c}`).toBe(true);
});

for (const [w, h] of [[320, 568], [360, 640], [568, 320], [768, 1024]]) {
  test(`Medium and Hard fit ${w}×${h}: 4 in order, why, and the mixed-up page, before and after`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    for (const [l, type, n] of [["medium", "order", 4], ["hard", "cause", 3], ["hard", "mixed", 5]]) {
      for (const locked of [false, true]) {
        await ask(page, l, "bread", type);
        await expect(page.locator("#stage .pic")).toHaveCount(n);
        const bad = await page.evaluate((locked) => {
          if (locked) { states[index].lost = true; renderQuestion(); }
          const out = [], hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          const seen = [...document.querySelectorAll("#stage .pic, #prompt, #msg, .buttons .btn, .arrow")].filter((e) => e.offsetWidth).map((e) => [e.id || e.className, e.getBoundingClientRect(), e.tagName]);
          for (const [k, r, tag] of seen) {
            if (r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5) out.push(`${k} off screen`);
            if (tag === "BUTTON" && (r.width < 44 || r.height < 44)) out.push(`${k} ${Math.round(r.width)}x${Math.round(r.height)}`);
          }
          seen.forEach(([k, a], i) => seen.slice(i + 1).forEach(([m, b]) => { if (hit(a, b)) out.push(`${k} × ${m}`); }));
          return out;
        }, locked);
        expect(bad, `${type} ${locked ? "locked" : "open"}`).toEqual([]);
      }
    }
  });
}
