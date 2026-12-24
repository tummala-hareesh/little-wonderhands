// Word Pictures: Easy | Medium | Hard, and "Change a letter" (cat to hat).
// Golden rules R1-R5 (one retry, then lock), C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp, prepare, toggleSettings, playedClips, clipExists, skipIntro } = require("../helpers");
const TAP_GAP = 400;

const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
const tile = (page, l) => page.locator(`#tiles .tile[data-letter="${l}"]`);
const said = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));
const clear = (page) => page.evaluate(() => { window.__clips.length = 0; });

/** One "change a letter" question. */
async function swap(page, to, from) {
  await page.evaluate(([t, f]) => {
    stopAudio();
    level = "hard"; mode = "swap";
    deck = [swapQuestion(SWAPS.find((s) => s.to === t && s.from === f))];
    states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0;
  }, [to, from]);
}

test.beforeEach(async ({ page }) => { await openApp(page, "word-pictures", { seed: 7 }); });

test("levels: today's short words until a grown-up chooses, then remembered for this game", async ({ page }) => {
  expect(await page.evaluate(() => level)).toBe("easy");
  await toggleSettings(page);
  await expect(chip(page, "level", "easy")).toHaveAttribute("aria-pressed", "true");
  for (const [v, words] of [["medium", "4 letters"], ["hard", "change one letter"]]) {
    await chip(page, "level", v).click();
    await expect(page.locator("#levelNote")).toContainText(words);
    await expect(page.locator("#modes")).toBeVisible({ visible: v === "hard" });
  }
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("hard");
});

test("levels: the playroom's level is used when this game has none; an odd one is ignored", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("ll.level", "medium"));
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => [level, deck[0].w.length])).toEqual(["medium", 4]);
  await page.evaluate(() => localStorage.setItem("ll.level", "expert"));
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("easy");
});

test("every level makes sound rounds, from easier to harder, no word twice", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (const l of ["easy", "medium", "hard"]) for (const m of ["mix", "spell", "swap"]) for (const size of [3, 5, 10]) {
      level = l; mode = m; roundSize = size;
      for (let i = 0; i < 60; i++) {
        const d = makeRound(), tag = `${l} ${m} ${size}`;
        const spell = d.filter((q) => !q.swap), sw = d.filter((q) => q.swap);
        if (d.length !== size) out.push(`${tag}: ${d.length}`);
        if (new Set(d.map((q) => q.w)).size !== size) out.push(`${tag}: a word twice`);
        if (sw.length !== (l !== "hard" || m === "spell" ? 0 : m === "swap" ? size : Math.floor(size / 2))) out.push(`${tag}: ${sw.length} swaps`);
        if (spell.some((q, k) => !LEVELS[l].len.includes(q.w.length) || (k && q.w.length < spell[k - 1].w.length))) out.push(`${tag}: lengths`);
        const order = sw.map((q) => SWAPS.findIndex((s) => s.from === q.swap.from && s.to === q.w));
        if (order.some((x, k) => k && x < order[k - 1])) out.push(`${tag}: swap order`);
        for (const q of sw) {
          const c = freshState(q).scr;
          if (new Set(c).size !== 3 || !c.includes(q.w[q.swap.at]) || c.includes(q.swap.from[q.swap.at])) out.push(`${q.w}: ${c}`);
        }
      }
    }
    return [...new Set(out)].slice(0, 10);
  });
  expect(problems).toEqual([]);
});

test("spelling: a miss says the sound to find and the word again", async ({ page }) => {
  await page.evaluate(() => { stopAudio(); deck = [WORDS.find((x) => x.w === "CAT")]; states = deck.map(freshState); renderQuestion(); });
  await tile(page, "C").click();
  await clear(page);
  await tile(page, "T").click();
  await expect.poll(() => said(page)).toEqual(["find", "ipa-ae", "w-cat"]);
});

test("change a letter: both pictures and words are given, and the right letter makes the new word", async ({ page }) => {
  await swap(page, "HAT", "CAT");
  await expect(page.locator("#pic")).toContainText("🐱");
  await expect(page.locator("#pic")).toContainText("🎩");
  await expect(page.locator("#slots .swap")).toHaveText("C");
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["this-says", "w-cat", "change-one", "w-hat"]);
  await clear(page);
  await tile(page, "H").click();
  await expect(page.locator("#slots")).toHaveText("HAT");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["ipa-h", "ipa-ae", "ipa-t", "w-hat"]);
  await expect(page.locator("#next")).toBeFocused();
});

test("change a letter: a miss says what that letter makes; the second one locks and shows the word", async ({ page }) => {
  await swap(page, "BUS", "BUG");
  await tile(page, "N").click();
  await expect(tile(page, "N")).toBeDisabled();
  await expect.poll(() => said(page)).toEqual(["that-says", "ipa-b", "ipa-uh", "ipa-n", "we-want", "w-bus"]);
  await expect(page.locator("#slots .swap")).toHaveText("G"); // back as it was
  await tile(page, "N").click({ force: true }); // dimmed: counts for nothing
  expect(await page.evaluate(() => states[0].tries)).toBe(1);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await tile(page, "D").click();
  await expect(page.locator("#slots")).toHaveText("BUS");
  await expect(page.locator("#slots .answer")).toHaveText("S");
  await expect(page.locator("#tiles .tile")).toHaveCount(0);
  await expect.poll(() => said(page)).toEqual(["here-it-is", "ipa-b", "ipa-uh", "ipa-s", "w-bus"]);
  expect(await page.evaluate(() => [states[0].lost, states[0].solved])).toEqual([true, false]);
  await page.locator("#next").click();
  await expect(page.locator("#practise")).toBeVisible();
  await page.locator("#practise").click();
  await expect(page.locator("#tiles .tile")).toHaveCount(3);
});

test("change a letter: two quick taps count once, and right on the retry counts", async ({ page }) => {
  await swap(page, "HAT", "CAT");
  await page.evaluate(() => { for (const l of ["M", "S"]) document.querySelector(`.tile[data-letter="${l}"]`).click(); });
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await page.waitForTimeout(TAP_GAP);
  await tile(page, "H").click();
  expect(await page.evaluate(() => states[0].solved)).toBe(true);
});

test("change a letter: keyboard, by typing or with arrows and Enter; Help me points at the letter", async ({ page }) => {
  await swap(page, "HAT", "CAT");
  await page.locator("#hintBtn").click();
  await expect(tile(page, "H")).toHaveClass(/hint/);
  await page.keyboard.press("q"); // not one of the letters: nothing
  expect(await page.evaluate(() => states[0].tries)).toBe(0);
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#tiles .tile").first()).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(page.locator("#tiles .tile").last()).toBeFocused();
  await tile(page, "H").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await swap(page, "BUG", "BAG");
  await page.keyboard.press("u");
  await expect(page.locator("#slots")).toHaveText("BUG");
});

test("a Hard round plays with no missing clips, in both voices", async ({ page }) => {
  await page.evaluate(() => { level = "hard"; mode = "mix"; newGame(); });
  for (const v of ["girl", "boy"]) {
    await page.evaluate((x) => { document.getElementById("voice").value = x; sayPrompt(); }, v);
    await page.locator("#next").click();
    await page.waitForTimeout(200);
  }
  const clips = await playedClips(page);
  expect(clips.some((c) => c.includes("/audio-m/"))).toBe(true);
  expect(clips.filter((c) => !clipExists(c))).toEqual([]);
});

for (const [w, h] of [[320, 568], [360, 640], [568, 320], [768, 1024]]) {
  test(`Hard fits ${w}×${h}, letters big enough to tap`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const check = () => page.evaluate(() => {
      const out = [], seen = [...document.querySelectorAll("#pic, #slots, #tiles .tile, #msg, .buttons .btn, .arrow")].map((e) => [e.id || e.className + e.textContent, e.getBoundingClientRect()]);
      for (const [k, r] of seen) {
        if (r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5) out.push(`${k} off screen`);
        if (/tile/.test(k) && Math.min(r.width, r.height) < 44) out.push(`${k} ${r.width}`);
      }
      const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      seen.forEach(([k, a], i) => seen.slice(i + 1).forEach(([m, b]) => { if (hit(a, b)) out.push(`${k} × ${m}`); }));
      return out;
    });
    await swap(page, "GOAT", "BOAT");
    expect(await check(), "change a letter").toEqual([]);
    await page.evaluate(() => { stopAudio(); deck = [WORDS.find((x) => x.w === "BANANA")]; states = deck.map(freshState); index = 0; renderQuestion(); });
    expect(await check(), "six letters").toEqual([]);
    const oneRow = () => page.evaluate(() => new Set([...document.querySelectorAll("#slots .slot")].map((e) => Math.round(e.getBoundingClientRect().top))).size);
    expect(await oneRow(), "six letters stay on one line").toBe(1);
    await page.evaluate(() => { states[0].solved = true; states[0].filled = 6; states[0].used = states[0].used.map(() => true); renderWord(); });
    expect((await check()).filter((x) => !/^tile/.test(x)), "the finished word").toEqual([]);
    await page.evaluate(() => { index = 1; renderQuestion(); });
    expect(await page.evaluate(() => {
      const a = document.querySelector(".win .shield").getBoundingClientRect(), b = document.getElementById("msg").getBoundingClientRect();
      return a.bottom <= b.top + 1 || a.right <= b.left + 1;
    }), "the shield is clear of its message").toBe(true);
  });
}
