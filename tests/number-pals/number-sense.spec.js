// Number Pals: Quick look (A6.4), Make it (A6.5), Good guess (A6.7) and Count back (A6.2).
// Golden rules R1-R8 (quiz vs free activity), C1, C4-C7, A1, A3, A4, V7.
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, toggleSettings, skipIntro } = require("../helpers");

const PLACES = { quick: [[20, 20], [50, 20], [80, 20], [35, 45], [65, 45]] };

/** Replace the round with fixed questions, filled in from the few fields each test cares about. */
async function setDeck(page, qs) {
  await page.evaluate(({ qs, PLACES }) => {
    stopAudio();
    deck = qs.map((q) => {
      const out = { ...q, thing: THINGS.find((t) => t.k === (q.thing || (q.type === "back" ? "star" : "bug"))) };
      if (q.type === "quick") Object.assign(out, { arrange: "random", spots: PLACES.quick.slice(0, q.n) });
      if (q.type === "make") out.n = q.total - q.from;
      if (q.type === "guess") out.spots = jarSpots(q.n);
      if (q.type === "back") {
        out.n = q.from;
        out.steps = Array.from({ length: q.from - 1 }, (_, i) => {
          const cur = q.from - i;
          return [cur - 1, cur + 1, cur + 2];
        });
      }
      return out;
    });
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
  }, { qs, PLACES });
}
const spoken = (page) =>
  page.evaluate(() => window.__clips.map((p) => clipText(decodeURIComponent(p).split("/").pop().replace(/\.wav$/, ""))));
const clear = (page) => page.evaluate(() => { window.__clips.length = 0; });
const choice = (page, v) => page.locator(`#choices .choice[data-value="${v}"]`);
const scene = (page) => page.locator("#stage .quick");
const curtain = (page) => page.locator("#stage .curtain");
const stars = (page) => page.locator("#stars");
const msg = (page) => page.locator("#msg");

test.beforeEach(async ({ page }) => {
  await openApp(page, "number-pals", { seed: 5 });
});

/* ---------- the questions themselves ---------- */

test("every new kind makes sound questions, at every range", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    const arranged = new Set(), totals = new Set();
    for (const r of [5, 10, 20]) {
      rangeMax = r;
      for (const kind of ["quick", "make", "guess", "back"]) {
        for (let i = 0; i < 400; i++) {
          const q = makeQuestion(kind), tag = `${kind}/${r} n${q.n}`;
          const bad = (why) => out.push(`${tag}: ${why}`);
          if (q.type !== kind || !THINGS.includes(q.thing)) bad("type or thing");
          if (!(q.n >= 1 && q.n <= r)) bad("out of range");
          const sets = kind === "back" ? q.steps : [q.choices];
          for (const c of sets) {
            if (c.length !== CHOICES || new Set(c).size !== CHOICES || c.some((x) => !NUMBERS[x - 1])) bad(`choices ${c}`);
            if (c.join() !== [...c].sort((a, b) => a - b).join()) bad("not in order");
          }
          if (kind === "quick") {
            arranged.add(q.arrange);
            if (q.n > 5 || q.spots.length !== q.n || !q.choices.includes(q.n)) bad("not a quick look");
          }
          if (kind === "make") {
            totals.add(q.total);
            if (q.from + q.n !== q.total || q.from < 1 || q.total > 10 || (r === 5 && q.total !== 5) || !q.choices.includes(q.n)) bad("parts");
          }
          if (kind === "back") {
            q.steps.forEach((c, k) => { if (!c.includes(q.from - k - 1) || c.includes(q.from - k)) bad(`step ${k}: ${c}`); });
            if (q.steps.length !== q.from - 1 || q.from > 10) bad("steps");
          }
          // things looked at never overlap and stay inside their picture (its width is 100)
          if (q.spots) {
            const s = kind === "quick" ? 15 : q.n > 12 ? 12 : 15, h = kind === "quick" ? 62 : 100;
            q.spots.forEach(([x, y], a) => {
              if (x < s / 2 || x > 100 - s / 2 || y < s / 2 || y > h - s / 2) bad(`${q.arrange} spot off the picture ${x},${y}`);
              q.spots.slice(a + 1).forEach(([u, v]) => { if (Math.max(Math.abs(x - u), Math.abs(y - v)) < s) bad(`${q.arrange} overlap`); });
            });
          }
        }
      }
    }
    if (arranged.size !== 4) out.push(`arrangements: ${[...arranged]}`);
    if (totals.size !== 6) out.push(`totals: ${[...totals]}`);
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});

/* ---------- Quick look (a quiz) ---------- */

test("Quick look: shows the things, hides them after about 2 seconds, then asks; also with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setDeck(page, [{ type: "quick", n: 4, choices: [3, 4, 5] }]);
  // looked at and timed inside the page, so a slow machine can't miss the 2 seconds
  const seen = await page.evaluate(() => {
    const el = document.querySelector("#stage .quick"), t0 = performance.now();
    new MutationObserver(() => { if (!el.classList.contains("open")) window.__hidAfter = window.__hidAfter || performance.now() - t0; })
      .observe(el, { attributes: true });
    sayPrompt();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "4", bubbles: true })); // no answering while looking
    return { open: el.classList.contains("open"), prompt: document.getElementById("prompt").textContent,
      answers: getComputedStyle(document.getElementById("choices")).visibility, solved: states[0].solved };
  });
  expect(seen).toEqual({ open: true, prompt: "Quick look!", answers: "hidden", solved: false });
  await expect(scene(page)).not.toHaveClass(/open/);
  expect(await page.evaluate(() => window.__hidAfter)).toBeGreaterThanOrEqual(1900);
  await expect(page.locator("#prompt")).toHaveText("How many did you see?");
  await expect(page.locator("#stage .look")).toHaveAttribute("aria-hidden", "true");
  await expect.poll(() => spoken(page)).toEqual(["Quick look!", "How many did you see?"]);
  await choice(page, 4).click();
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(scene(page)).toHaveClass(/open/);
  await expect(curtain(page)).toHaveCount(0);
  await expect(page.locator("#stage .spot .badge")).toHaveText(["1", "2", "3", "4"]);
});

test("Quick look: tapping the curtain looks again, as often as you like", async ({ page }) => {
  await setDeck(page, [{ type: "quick", n: 3, choices: [2, 3, 4] }]);
  await expect(curtain(page)).toHaveAttribute("aria-label", "Look again");
  for (let i = 0; i < 2; i++) {
    await curtain(page).click();
    await expect(scene(page)).toHaveClass(/open/);
    await expect(scene(page)).not.toHaveClass(/open/);
  }
  await expect.poll(() => spoken(page)).toEqual(["Look again!", "How many did you see?", "Look again!", "How many did you see?"]);
  expect(await page.evaluate(() => states[0].tries)).toBe(0);
});

test("Quick look: one wrong tap looks again, two lock it and count the things (R2, R3, R5)", async ({ page }) => {
  await setDeck(page, [{ type: "quick", n: 3, choices: [2, 3, 4] }]);
  await choice(page, 4).click();
  await expect(scene(page)).toHaveClass(/open/);
  await expect(page.locator("#choices")).toBeVisible();
  await expect(choice(page, 4)).toHaveClass(/tried/);
  await choice(page, 2).click();
  await expect(choice(page, 3)).toHaveClass(/answer/);
  await expect(msg(page)).toHaveText("Here it is! 3 bugs!");
  await expect(page.locator("#stage .spot .badge")).toHaveText(["1", "2", "3"]);
  await expect.poll(async () => (await spoken(page)).slice(-5)).toEqual(["Here it is!", "one", "two", "three", "bugs"]);
  await page.locator("#hintBtn").click(); // locked: help counts, never closes the curtain
  await expect(scene(page)).toHaveClass(/open/);
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 3).click();
  await expect(stars(page)).toHaveText("⭐ 0");
});

test("Quick look: a burst of taps counts once (R1); leaving mid-look never closes a later curtain", async ({ page }) => {
  await setDeck(page, [{ type: "quick", n: 3, choices: [2, 3, 4] }, { type: "make", from: 4, total: 5, choices: [1, 2, 3] }]);
  await page.evaluate(() => { for (const v of [4, 2]) document.querySelector(`#choices .choice[data-value="${v}"]`).click(); });
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await page.locator("#next").click();
  await clear(page);
  await page.waitForTimeout(2300);
  await expect(page.locator("#prompt")).toContainText("How many more to make 5?");
  expect(await spoken(page)).not.toContain("How many did you see?");
  await expect(page.locator("#choices")).toBeVisible();
});

test("Quick look: Help me looks again, then points at the answer", async ({ page }) => {
  await setDeck(page, [{ type: "quick", n: 5, choices: [3, 4, 5] }]);
  await page.locator("#hintBtn").click();
  await expect(scene(page)).toHaveClass(/open/);
  await expect(choice(page, 5)).toHaveClass(/hint/);
  await expect(scene(page)).not.toHaveClass(/open/);
});

test("Quick look: left alone for 10 seconds, it looks again once and points at the answer (C7)", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await setDeck(page, [{ type: "quick", n: 2, choices: [1, 2, 3] }]);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.runFor(10_500);
  await expect(scene(page)).toHaveClass(/open/);
  await page.clock.runFor(2_500);
  await expect(scene(page)).not.toHaveClass(/open/);
  await expect(choice(page, 2)).toHaveClass(/hint/);
  await page.clock.runFor(12_000);
  await expect(scene(page)).not.toHaveClass(/open/); // no endless peeking while nobody is there
});

/* ---------- Make it (a quiz) ---------- */

test("Make it: 6 and 4 make 10, said and shown in two colours", async ({ page }) => {
  await setDeck(page, [{ type: "make", from: 6, total: 10, choices: [3, 4, 7] }]);
  await expect(page.locator("#prompt")).toHaveText("6 bugs. How many more to make 10?");
  await expect(page.locator("#stage .have")).toHaveCount(6);
  await expect(page.locator("#stage .obj.gap")).toHaveCount(4);
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["six", "bugs", "How many more to make", "ten"]);
  await clear(page);
  await page.locator("#stage .gap").nth(1).click(); // the empty spaces can be counted
  await page.locator("#stage .gap").nth(3).click();
  await expect.poll(() => spoken(page)).toEqual(["one", "two"]);
  await choice(page, 4).click();
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("6 and 4 make 10!");
  await expect(page.locator("#stage .gap.fill")).toHaveCount(4);
  await expect.poll(async () => (await spoken(page)).slice(-5)).toEqual(["six", "and", "four", "make", "ten"]);
});

test("Make it: one wrong counts the spaces, two lock and say the parts", async ({ page }) => {
  await setDeck(page, [{ type: "make", from: 3, total: 5, choices: [1, 2, 3] }]);
  await choice(page, 3).click();
  await expect(msg(page)).toHaveText("Let's count again!");
  await expect.poll(() => spoken(page)).toEqual(["Let's count again!", "one", "two"]);
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 1).click();
  await expect(choice(page, 2)).toHaveClass(/answer/);
  await expect(msg(page)).toHaveText("Here it is! 3 and 2 make 5!");
  await expect.poll(async () => (await spoken(page)).slice(-6)).toEqual(["Here it is!", "three", "and", "two", "make", "five"]);
  await expect(stars(page)).toHaveText("⭐ 0");
});

/* ---------- Good guess (a free activity) ---------- */

for (const [guess, line, clip] of [
  [2, "Good guess! There are more than that. You guessed 2. There are 9!", "Good guess! There are more than that."],
  [10, "What a close guess! You guessed 10. There are 9!", "What a close guess!"],
]) {
  test(`Good guess: guessing ${guess} for 9 is kind, counts them all, and is never missed (R7)`, async ({ page }) => {
    await setDeck(page, [{ type: "guess", n: 9, choices: [2, 5, 10] }]);
    await expect(page.locator("#prompt")).toHaveText("How many bugs? Make a guess!");
    await expect(page.locator("#stage .spot")).toHaveCount(9);
    await expect(choice(page, 5).locator("circle")).toHaveCount(5);
    await choice(page, guess).click();
    await expect(msg(page)).toHaveText(line);
    await expect(choice(page, guess)).toHaveClass(/picked/);
    await expect(page.locator("#stage .spot .badge")).toHaveCount(9);
    await expect.poll(() => spoken(page)).toEqual(
      ["Let's count and see!", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "bugs", clip]);
    await expect(stars(page)).toHaveText("⭐ 1");
    await page.waitForTimeout(TAP_GAP);
    await choice(page, 5).click(); // the guess is made
    await expect(choice(page, 5)).not.toHaveClass(/picked/);
    await expect(page.locator("body")).not.toContainText(/wrong/i);
  });
}

test("Good guess: exact and too-many guesses; leaving mid-count keeps the star and the whole count", async ({ page }) => {
  await setDeck(page, [{ type: "guess", n: 5, choices: [2, 5, 10] }, { type: "guess", n: 4, choices: [2, 5, 10] }]);
  await choice(page, 5).click();
  await expect(msg(page)).toHaveText("You guessed it! There are 5!");
  await page.locator("#next").click();
  await page.evaluate(() => { document.querySelector('#choices .choice[data-value="10"]').click(); goNext(); });
  await expect(page.locator("#stage .win .shield")).toBeVisible();
  await page.locator("#back").click();
  await expect(msg(page)).toHaveText("Good guess! There are fewer than that. You guessed 10. There are 4!");
  await expect(page.locator("#stage .spot .badge")).toHaveCount(4);
});

/* ---------- Count back (a free activity) ---------- */

test("Count back: one star goes out for each number, then blast off and the closing line", async ({ page }) => {
  await setDeck(page, [{ type: "back", from: 4 }]);
  await expect(page.locator("#prompt")).toHaveText("Count back from 4!");
  await expect(page.locator("#stage .rocket")).toHaveAttribute("aria-label", "A rocket and 4 stars");
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["Count back from", "four", "What comes next?"]);
  await clear(page);
  for (const v of [3, 2]) {
    await choice(page, v).click();
    await expect(page.locator("#stage .lit")).toHaveCount(v);
    await expect(page.locator("#stage .num")).toHaveText(String(v));
    await page.waitForTimeout(TAP_GAP);
  }
  await expect(stars(page)).toHaveText("⭐ 0");
  await choice(page, 1).click();
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#stage .rocket")).toHaveClass(/up/);
  await expect(page.locator("#choices .steps span")).toHaveText(["4", "3", "2", "1"]);
  await expect(msg(page)).toContainText("Counting back, the numbers get smaller. Counting forward, they get bigger!");
  await expect.poll(async () => (await spoken(page)).slice(0, 4)).toEqual(["three", "two", "one", "Blast off!"]);
  await expect.poll(async () => (await spoken(page)).slice(-1)).toEqual(["Counting back, the numbers get smaller. Counting forward, they get bigger!"]);
});

test("Count back: a wrong number counts back again and never locks; ▶ and ◀ keep the place (R7, R8)", async ({ page }) => {
  await setDeck(page, [{ type: "back", from: 5 }, { type: "back", from: 4 }]);
  await choice(page, 4).click();
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await choice(page, 5).click();
  await expect(choice(page, 5)).toHaveClass(/tried/);
  await expect.poll(() => spoken(page)).toEqual(["Let's count again!", "five", "four", "What comes next?"]);
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 6).click();
  expect(await page.evaluate(() => states[0].lost)).toBe(false);
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(page.locator("#stage .lit")).toHaveCount(4);
  await page.locator("#hintBtn").click();
  await expect(choice(page, 3)).toHaveClass(/hint/);
  // a mash on the right number moves one step only (R1)
  await page.waitForTimeout(TAP_GAP); // the wrong tap above still holds the one-tap window on a fast machine
  await page.evaluate(() => { for (let i = 0; i < 3; i++) { const b = document.querySelector("#choices .choice"); b.click(); } });
  await expect(page.locator("#stage .lit")).toHaveCount(3);
});

test("keyboard: digits count back, and focus stays on the answers", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [{ type: "back", from: 3 }]);
  await choice(page, 2).focus();
  await page.keyboard.press("9"); // not offered: nothing happens
  expect(await spoken(page)).toEqual([]);
  await page.keyboard.press("Enter");
  await expect(page.locator("#stage .lit")).toHaveCount(2);
  await expect(page.locator("#choices .choice").first()).toBeFocused();
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("1");
  await expect(stars(page)).toHaveText("⭐ 1");
});

/* ---------- settings, audio, motion, layout ---------- */

test("settings: each new game chip has a picture and a word, and starts that kind", async ({ page }) => {
  await toggleSettings(page);
  await expect(page.locator(".modes .chip")).toHaveCount(10);
  for (const [kind, words] of [["make", "Make it"], ["guess", "Good guess"], ["back", "Count back"], ["quick", "Quick look"], ["train", "Number train"]]) {
    const chip = page.locator(`.chip[data-group="mode"][data-val="${kind}"]`);
    await expect(chip).toContainText(words);
    await expect(chip.locator(".ico")).toHaveAttribute("aria-hidden", "true");
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate((k) => deck.every((q) => q.type === k), kind)).toBe(true);
  }
});

test("no missing audio (404) in the new kinds, in both voices", async ({ page }) => {
  for (const voice of ["girl", "boy"]) {
    await page.evaluate((v) => { document.getElementById("voice").value = v; }, voice);
    await setDeck(page, [{ type: "make", from: 2, total: 5, choices: [2, 3, 4] }, { type: "guess", n: 4, choices: [2, 5, 10] },
      { type: "back", from: 2 }, { type: "quick", n: 2, choices: [1, 2, 3] }]);
    await choice(page, 3).click();
    await page.locator("#next").click();
    await choice(page, 2).click();
    await page.waitForTimeout(TAP_GAP);
    await page.locator("#next").click();
    await choice(page, 1).click();
    await page.waitForTimeout(TAP_GAP);
    await page.locator("#next").click();
    await choice(page, 2).click();
    await page.waitForTimeout(300);
    const played = await playedClips(page);
    expect(played.length).toBeGreaterThan(15);
    expect(played.every((p) => p.includes(voice === "boy" ? "/audio-m/" : "/audio/"))).toBe(true);
    expect(played.filter((p) => !clipExists(p))).toEqual([]);
  }
});

test("with motion allowed the curtain and rocket move; with reduced motion they just change (A4)", async ({ page }) => {
  await setDeck(page, [{ type: "quick", n: 2, choices: [1, 2, 3] }]);
  const slide = () => page.evaluate(() => getComputedStyle(document.querySelector(".curtain"), "::before").transitionDuration);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await slide()).toBe("0s");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await slide()).toBe("0.25s");
});

for (const [w, h] of [[320, 568], [360, 740], [390, 844], [667, 375], [844, 390], [1280, 800]]) {
  test(`at ${w}×${h} the new kinds fit: nothing cut off, overlapping, under the arrows or under 44 px`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const problems = [];
    for (const [q, done] of [
      [{ type: "quick", n: 5, choices: [3, 4, 5] }], [{ type: "make", from: 6, total: 10, choices: [3, 4, 7] }],
      [{ type: "make", from: 6, total: 10, choices: [3, 4, 7] }, true], [{ type: "guess", n: 19, choices: [5, 10, 20] }],
      [{ type: "guess", n: 19, choices: [5, 10, 20] }, true], [{ type: "back", from: 10 }], [{ type: "back", from: 10 }, true],
    ]) {
      await setDeck(page, [q]);
      if (done) await page.evaluate(() => { Object.assign(states[0], { solved: true, guess: 10 }); renderQuestion(); });
      problems.push(...(await page.evaluate((done) => {
        const box = (e) => e.getBoundingClientRect();
        const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
        const name = (e) => `${deck[0].type}${done ? " done" : ""}: ${e.id || e.className}`;
        const arrows = [...document.querySelectorAll("#back, #next, header")];
        const parts = [...document.querySelectorAll("#prompt, #stage, #msg, #choices, #sayBtn, #hintBtn")];
        const bad = [];
        parts.forEach((a, i) => {
          const r = box(a);
          if (r.left < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push(`${name(a)} off screen`);
          for (const b of [...arrows, ...parts.slice(i + 1)]) if (hit(r, box(b))) bad.push(`${name(a)} over ${b.id || b.tagName}`);
        });
        for (const b of document.querySelectorAll("#stage button, #choices button")) if (box(b).width < 44 || box(b).height < 44) bad.push(`${name(b)} small`);
        return bad;
      }, done)));
    }
    expect(problems).toEqual([]);
  });
}
