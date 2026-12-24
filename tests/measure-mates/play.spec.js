// Browser play-through tests for Measure Mates (golden rules R1–R15, C, A, V).
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, swipe, toggleSettings, skipIntro } = require("../helpers");

const current = (page) =>
  page.evaluate(() => (index >= deck.length ? null : { index, type: deck[index].type, cmp: deck[index].cmp, answer: deck[index].answer }));

/**
 * Replace the round with fixed questions. Each is [cmp, kind or null, values...]:
 * ["longer", "pencil", 4, 9] = two pencils 4 and 9 long; ["heavier", null, "rock", "feather"] = a see-saw;
 * ["covermore", "leaf", 0.5, 1] = two leaves by size; ["covermore", "rug", [6, 1], [3, 3]] = rugs by tiles.
 */
async function setDeck(page, qs) {
  await page.evaluate((qs) => {
    stopAudio();
    const cols = COLOURS.map((c) => c.k);
    deck = qs.map(([cmp, kind, ...vals]) => {
      const type = COMPARE.find((c) => c.k === cmp).type;
      const items = type === "mass"
        ? vals.map((k) => ({ k, v: WEIGHTS.find((w) => w.k === k).g }))
        : vals.map((v, i) => ({ k: kind, col: cols[i],
            ...(type !== "area" ? { v } : Array.isArray(v) ? { v: v[0] * v[1], w: v[0], h: v[1] } : { v: v * v, s: v }) }));
      const q = { type, cmp, items };
      q.answer = answerIndex(q);
      return q;
    });
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
  }, qs);
}

/** What the game said: clip texts (in order), then device-voice speech (in order). */
const spoken = (page) =>
  page.evaluate(() => [
    ...window.__clips.map((p) => clipText(decodeURIComponent(p).split("/").pop().replace(/\.wav$/, ""))),
    ...window.__spoken,
  ]);
const clearSpoken = (page) => page.evaluate(() => { window.__spoken.length = 0; window.__clips.length = 0; });
const choice = (page, i) => page.locator(`#stage .choice[data-value="${i}"]`);
const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);

test.beforeEach(async ({ page }) => {
  await openApp(page, "measure-mates", { seed: 5 });
});

test("starts a 6-question round, a mix of all four, with a spoken question", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(6);
  const types = await page.evaluate(() => deck.map((q) => q.type).sort());
  expect([...new Set(types)]).toEqual(["area", "capacity", "length", "mass"]);
  const q = await current(page);
  await expect(page.locator("#prompt")).toHaveText(/^Which one (is|holds|covers) [a-z]+\?$/);
  await expect.poll(() => spoken(page)).toEqual([await page.locator("#prompt").textContent()]);
  await expect(page.locator("#stage .choice")).toHaveCount(2);
  expect(q.index).toBe(0);
  await expect(page.locator("#back")).toBeDisabled();
});

test("Longer: the things are lined up at one start line; tap the longer one", async ({ page }) => {
  await setDeck(page, [["longer", "pencil", 4, 9], ["shorter", "snake", 8, 3]]);
  await expect(page.locator("#prompt")).toHaveText("Which one is longer?");
  await expect(choice(page, 0)).toHaveAttribute("aria-label", "red pencil");
  // every thing starts at the same place; the 9-long one reaches further
  const boxes = await page.locator("#stage .thing").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  expect(boxes).toHaveLength(2);
  expect(Math.abs(boxes[0].left - boxes[1].left)).toBeLessThan(1);
  expect(boxes[1].width).toBeGreaterThan(boxes[0].width * 2);
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["Which one is longer?"]);
  await clearSpoken(page);
  await choice(page, 1).click();
  await expect(choice(page, 1)).toHaveClass(/done/);
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("This one is longer!");
  await expect(page.locator("#msg")).toHaveText(/This one is longer! It goes further\.$/);
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(["This one is longer!", "It goes further."]);
  await expect(page.locator("#progress .dot.on")).toHaveCount(1);
});

test("a wrong tap wobbles, dims and says Try again; the second miss locks and shows the answer", async ({ page }) => {
  await page.evaluate(() => { level = "medium"; });
  await setDeck(page, [["shorter", "scarf", 5, 9, 2], ["longer", "pencil", 3, 8]]);
  await expect(page.locator("#stage .choice")).toHaveCount(3);
  await choice(page, 0).click();
  await expect(choice(page, 0)).toHaveClass(/wobble/);
  await expect(choice(page, 0)).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect.poll(() => spoken(page)).toEqual(["Try again!", "Which one is shorter?"]);
  await page.waitForTimeout(TAP_GAP);
  await clearSpoken(page);
  await choice(page, 1).click();
  await expect(choice(page, 2)).toHaveClass(/answer/);
  await expect(choice(page, 2)).toHaveAttribute("aria-label", /, the answer$/);
  await expect(page.locator("#msg")).toHaveText("Here it is! This one is shorter! It stops first.");
  await expect.poll(() => spoken(page)).toEqual(["Here it is!", "This one is shorter!", "It stops first."]);
  // locked: the right answer now changes nothing (R5)
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 2).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
  await expect(page.locator("body")).not.toContainText(/wrong/i);
  // ◀ comes back to the same locked result
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(choice(page, 2)).toHaveClass(/answer/);
  await expect(page.locator("#msg")).toHaveText("Here it is! This one is shorter! It stops first.");
});

test("right on the second tap still counts (R4)", async ({ page }) => {
  await setDeck(page, [["longer", "snake", 3, 7]]);
  await choice(page, 0).click();
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 1).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  expect(await page.evaluate(() => [states[0].solved, states[0].tries])).toEqual([true, 1]);
});

test("a double tap or mashing counts once (R1)", async ({ page }) => {
  await page.evaluate(() => { level = "medium"; });
  await setDeck(page, [["longer", "caterpillar", 2, 5, 9], ["longer", "pencil", 3, 8]]);
  await choice(page, 0).dblclick();
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 2).click();
  await choice(page, 2).click({ force: true });
  await choice(page, 2).click({ force: true });
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  expect(await page.evaluate(() => index)).toBe(0);
});

test("Heavier, Easy: the see-saw already shows it; the heavy side is down", async ({ page }) => {
  await setDeck(page, [["heavier", null, "feather", "rock"], ["lighter", null, "elephant", "apple"]]);
  await expect(page.locator("#prompt")).toHaveText("Which one is heavier?");
  await expect(page.locator(".seesaw")).toHaveAttribute("data-tilt", "right");
  await expect(choice(page, 0)).toHaveAttribute("aria-label", "feather");
  await expect(choice(page, 1)).toContainText("🪨");
  await choice(page, 1).click();
  await expect(page.locator("#prompt")).toHaveText("The rock is heavier!");
  await expect(page.locator("#msg")).toHaveText(/The rock is heavier! Its side of the see-saw goes down\.$/);
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(["the rock", "is heavier!", "Its side of the see-saw goes down."]);
  await page.locator("#next").click();
  await expect(page.locator(".seesaw")).toHaveAttribute("data-tilt", "left");
  await choice(page, 1).click();
  await expect(page.locator("#prompt")).toHaveText("The apple is lighter!");
});

test("Heavier, Medium: the see-saw waits level, then tips once answered", async ({ page }) => {
  await page.evaluate(() => { level = "medium"; });
  await setDeck(page, [["lighter", null, "dog", "leaf"]]);
  await expect(page.locator(".seesaw")).toHaveAttribute("data-tilt", "level");
  await expect(page.locator("#msg")).toHaveText("Think! Then tap one.");
  await choice(page, 0).click();
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await expect(page.locator(".seesaw")).toHaveAttribute("data-tilt", "level");
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 1).click();
  await expect(page.locator(".seesaw")).toHaveAttribute("data-tilt", "left");
  await expect(page.locator("#prompt")).toHaveText("The leaf is lighter!");
});

test("Holds more: tapping fills every cup at the same pour; the big one takes longest", async ({ page }) => {
  await setDeck(page, [["more", "bucket", 0.25, 1], ["less", "glass", 0.7225, 0.25]]);
  await expect(page.locator("#prompt")).toHaveText("Which one holds more?");
  await expect(page.locator("#stage .choice.full")).toHaveCount(0);
  await expect(choice(page, 1)).toHaveAttribute("aria-label", "blue bucket");
  const sizes = await page.locator("#stage .cup svg").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  expect(sizes[1]).toBeGreaterThan(sizes[0] * 1.8);
  await choice(page, 1).click();
  await expect(page.locator("#stage .choice.full")).toHaveCount(2);
  const pour = await page.locator("#stage .cup").evaluateAll((els) => els.map((e) => parseFloat(e.style.getPropertyValue("--t"))));
  expect(pour[1]).toBeGreaterThan(pour[0] * 3);
  await expect(page.locator("#prompt")).toHaveText("This one holds more!");
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(["This one holds more!", "It takes more water to fill."]);
  await page.locator("#next").click();
  await expect(page.locator("#prompt")).toHaveText("Which one holds less?");
  await choice(page, 1).click();
  await expect(page.locator("#msg")).toHaveText(/This one holds less! It fills up first\.$/);
});

test("Covers more, Easy: the small one slides onto the big one and fits inside", async ({ page }) => {
  await setDeck(page, [["covermore", "leaf", 0.55, 1], ["coverless", "blanket", 1, 0.45]]);
  await expect(page.locator("#prompt")).toHaveText("Which one covers more?");
  await expect(choice(page, 0)).toHaveAttribute("aria-label", "red leaf");
  await expect(page.locator(".floor")).not.toHaveClass(/over/);
  await choice(page, 1).click();
  await expect(page.locator("#prompt")).toHaveText("This one covers more!");
  await expect(page.locator("#msg")).toHaveText(/This one covers more! The other one fits inside it\.$/);
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(["This one covers more!", "The other one fits inside it."]);
  const inside = () => page.evaluate(() => {
    const [a, b] = [...document.querySelectorAll(".mat .thing")].map((e) => e.getBoundingClientRect());
    const [s, l] = a.width < b.width ? [a, b] : [b, a];
    return s.left > l.left && s.right < l.right && s.top > l.top && s.bottom < l.bottom;
  });
  await expect.poll(inside).toBe(true);
  await page.locator("#next").click();
  await expect(page.locator("#prompt")).toHaveText("Which one covers less?");
  await choice(page, 1).click();
  await expect(page.locator("#msg")).toHaveText(/This one covers less! It fits inside the other one\.$/);
  await expect.poll(inside).toBe(true);
  await page.locator("#back").click(); // locked: still shown
  await expect(page.locator(".floor")).toHaveClass(/over/);
});

test("Covers more, Medium: the longer rug covers less; same-size tiles are counted to show it", async ({ page }) => {
  await page.evaluate(() => { level = "medium"; });
  await setDeck(page, [["covermore", "rug", [3, 3], [6, 1]], ["coverless", "rug", [2, 2], [5, 1]]]);
  await expect(page.locator(".tile")).toHaveCount(0);
  await choice(page, 1).click();
  // after a miss the tiles are laid without numbers, for the child to count
  await expect(page.locator("#msg")).toHaveText("Try again! Count the tiles!");
  await expect(choice(page, 1)).toHaveClass(/tried/);
  await expect(choice(page, 0).locator(".tile")).toHaveText(Array(9).fill(""));
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 0).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(choice(page, 0).locator(".tile")).toHaveText(["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
  await expect(choice(page, 1).locator(".tile")).toHaveCount(6);
  const sides = await page.locator(".tile").evaluateAll((els) => els.map((e) => [Math.round(e.offsetWidth), Math.round(e.offsetHeight)].join("x")));
  expect(new Set(sides).size, "every tile is the same square").toBe(1);
  await expect.poll(async () => (await spoken(page)).slice(3), { timeout: 8000 }).toEqual([
    "This one covers more!", "Let's count the tiles!", "1", "2", "3", "4", "5", "6",
    "1", "2", "3", "4", "5", "6", "7", "8", "9", "It takes more tiles."]);
  await expect(page.locator(".tile.laid")).toHaveCount(15);
  await page.locator("#next").click();
  // two misses lock it; leaving while the tiles are being counted never hides them
  await page.evaluate(() => { states[1].tries = 1; });
  await choice(page, 1).click();
  await expect(choice(page, 0)).toHaveClass(/answer/);
  await page.evaluate(() => stopAudio());
  await expect(page.locator(".floor")).not.toHaveClass(/counting/);
  await expect(page.locator("#msg")).toHaveText("Here it is! This one covers less! It takes fewer tiles.");
});

test("keys: 1–3 pick an answer; Up/Down move focus and Enter taps", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [["longer", "pencil", 3, 8], ["heavier", null, "egg", "pumpkin"]]);
  await page.keyboard.press("1");
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("2");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(choice(page, 0)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(choice(page, 1)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

test("Help me makes the right one glow and asks again", async ({ page }) => {
  await setDeck(page, [["shorter", "pencil", 9, 4]]);
  await page.locator("#hintBtn").click();
  await expect(choice(page, 1)).toHaveClass(/hint/);
  await expect(page.locator("#stage .hint")).toHaveCount(1);
  await expect(page.locator("#msg")).toHaveText("Here's a clue! 💡");
  await expect.poll(() => spoken(page)).toEqual(["Which one is shorter?"]);
});

test("a hint appears by itself after 10 seconds, not before", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await page.clock.fastForward(5_000);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.fastForward(5_500);
  await expect(page.locator(".hint")).toHaveCount(1);
});

test("all right: the victory shield, a look-around idea, and Play again restarts", async ({ page }) => {
  test.slow();
  for (let i = 0; i < 6; i++) {
    const q = await current(page);
    await choice(page, q.answer).click();
    await expect(page.locator("#stars")).toHaveText(`⭐ ${i + 1}`);
    await page.locator("#next").click();
  }
  await expect(page.locator("#msg")).toHaveText(/^You got 6 of 6! Here is your shield!/);
  await expect(page.locator("#finish .win .shield")).toBeVisible();
  await expect(page.locator("#finish")).toContainText("Can you find something longer than your hand, with a grown-up?");
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Play again");
  await expect(page.locator("#sayBtn")).toBeDisabled();
  await expect.poll(() => spoken(page)).toContain("You got them all! Here is your shield!");
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("ll.plays")));
  expect(Object.values(log.days)[0]["measure-mates"]).toEqual({ rounds: 1, stars: 6 });
  await page.locator("#next").click();
  expect((await current(page)).index).toBe(0);
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
});

test("▶ leaves a question unanswered; skipping everything gets Let's practise, no shield, no log", async ({ page }) => {
  await setDeck(page, [["more", "mug", 0.25, 1]]);
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
  await expect(page.locator("#finish .shield")).toHaveCount(0);
  expect(await page.evaluate(() => [states[0].solved, states[0].lost, states[0].tries])).toEqual([false, false, 0]);
  expect(await page.evaluate(() => localStorage.getItem("ll.plays"))).toBeNull();
});

test("a missed question: Good job, no shield, and Practise again replays just that one", async ({ page }) => {
  await page.evaluate(() => { level = "medium"; });
  await setDeck(page, [["longer", "pencil", 2, 6, 9], ["heavier", null, "car", "sock"]]);
  await choice(page, 0).click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 1).click();
  await page.locator("#next").click();
  await choice(page, 0).click();
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await expect(page.locator("#finish .shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(1);
  await expect(page.locator("#prompt")).toHaveText("Which one is longer?");
  await choice(page, 2).click();
  await page.locator("#next").click();
  await expect(page.locator("#finish .win .shield")).toBeVisible();
});

test("arrow keys move between questions; browser shortcuts don't", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await page.keyboard.press("ArrowRight");
  expect((await current(page)).index).toBe(1);
  await page.keyboard.press("ArrowLeft");
  expect((await current(page)).index).toBe(0);
  await page.keyboard.press("Alt+ArrowRight");
  expect((await current(page)).index).toBe(0);
});

test("swipe left goes to the next question, swipe right goes back", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await swipe(page, -150);
  expect((await current(page)).index).toBe(1);
  await swipe(page, 150);
  expect((await current(page)).index).toBe(0);
});

test("settings: game, level and round size each start a new game; Esc closes", async ({ page }) => {
  await toggleSettings(page);
  await expect(page.locator("#setup")).toHaveClass(/open/);
  await chip(page, "round", 3).click();
  await expect(page.locator("#progress .dot")).toHaveCount(3);
  await expect(chip(page, "round", 3)).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "round", 6)).toHaveAttribute("aria-pressed", "false");
  for (const m of ["length", "mass", "capacity", "area"]) {
    await chip(page, "mode", m).click();
    expect(await page.evaluate(() => deck.map((q) => q.type)), m).toEqual([m, m, m]);
  }
  await chip(page, "mode", "length").click();
  await chip(page, "level", "medium").click();
  await expect(page.locator("#stage .choice")).toHaveCount(3);
  await expect(chip(page, "level", "medium")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
  await expect(page.locator("#settingsBtn")).toHaveAttribute("aria-expanded", "false");
});

test("a quick tap on ⚙ only nudges it; settings need the 2 s hold (C9)", async ({ page }) => {
  await page.locator("#settingsBtn").click();
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
});

test("no missing audio (404) during play in either voice", async ({ page }) => {
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await setDeck(page, [["lighter", null, "bike", "strawberry"], ["less", "bowl", 0.36, 1]]);
  await choice(page, 0).click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 1).click();
  await toggleSettings(page);
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await page.locator("#next").click();
  await choice(page, 0).click();
  await page.waitForTimeout(300);
  const played = await playedClips(page);
  if (!(await page.evaluate(() => CLIPS_RECORDED))) expect(played).toEqual([]);
  else {
    expect(played.some((p) => p.includes("/audio/"))).toBe(true);
    expect(played.some((p) => p.includes("/audio-m/"))).toBe(true);
    expect(played.filter((p) => !clipExists(p))).toEqual([]);
  }
  expect(bad).toEqual([]);
});

test("a clip that fails to play falls back to the device voice", async ({ page }) => {
  await openApp(page, "measure-mates", { seed: 5, failClips: true });
  await setDeck(page, [["heavier", null, "mouse", "cat"]]);
  await page.locator("#sayBtn").click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["Which one is heavier?"]);
});

test("the home button goes back to the playroom", async ({ page }) => {
  await expect(page.locator("a.home")).toHaveAttribute("href", "../../micro-apps/index.html");
  await expect(page.locator("a.home")).toHaveAttribute("aria-label", "Home");
});

// The ◀ ▶ arrows are fixed on screen; nothing a child taps may sit under them, even on small phones (C4, C5).
for (const [w, h] of [[320, 568], [360, 740], [568, 320], [412, 915], [1280, 720]]) {
  test(`at ${w}×${h} everything fits, nothing sits under the ◀ ▶ arrows, targets are 44 px`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => { level = "medium"; });
    const problems = [];
    for (const q of [["longer", "scarf", 2, 6, 10], ["heavier", null, "elephant", "mouse"], ["more", "bucket", 0.25, 0.518, 1],
      ["covermore", "leaf", 0.55, 1], ["covermore", "rug", [6, 1], [3, 3]], ["coverless", "rug", [4, 2], [3, 3]], ["coverless", "rug", [5, 1], [4, 2]]]) {
      await setDeck(page, [q]);
      await choice(page, await page.evaluate(() => deck[0].answer)).click(); // the answered look (filled cups, tipped see-saw) must fit too
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
      problems.push(...(await page.evaluate(() => {
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const out = [...document.querySelectorAll("#stage .choice, .buttons .btn, #prompt, #msg, header a, header button")]
          .map((e) => [e, e.getBoundingClientRect()])
          .filter(([e, r]) => arrows.some((a) => hit(a, r)) || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.left < -1 || r.top < -1 ||
            (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44)))
          .map(([e]) => `${deck[0].type}: ${e.id || e.className} ${e.getAttribute("aria-label")}`);
        if (document.documentElement.scrollWidth > innerWidth) out.push(`${deck[0].type}: sideways scroll`);
        return out;
      })));
    }
    expect(problems).toEqual([]);
  });
}
