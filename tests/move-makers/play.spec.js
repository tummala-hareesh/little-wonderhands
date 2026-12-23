// Browser play-through tests for Move Makers (golden rules R1–R15, C, V, A; T2 and T3).
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, swipe, toggleSettings } = require("../helpers");

/** Replace the round with fixed activities, past "Make some room!". */
async function setDeck(page, qs, { level = "easy" } = {}) {
  await page.evaluate(([qs, lv]) => {
    stopAudio();
    level = lv;
    deck = qs.map((q) => buildQuestion({ kids: [0, 1], ...q }));
    states = deck.map(freshState);
    index = 0; ready = true;
    renderQuestion();
    window.__spoken.length = 0; window.__clips.length = 0; window.__tunes.length = 0;
  }, [qs, level]);
}
const spoken = (page) => page.evaluate(() => [
  ...window.__clips.map((p) => clipText(decodeURIComponent(p).split("/").pop().replace(/\.wav$/, ""))), ...window.__spoken]);
const tunes = (page) => page.evaluate(() => window.__tunes.slice());
const choice = (page, k) => page.locator(`#choices .choice[data-k="${k}"]`);
const go = (page) => page.locator("#goBtn");
const moving = (page) => page.evaluate(() => !!run);
const clickThe = (page, sel) => page.evaluate((s) => document.querySelector(s).click(), sel);

/** Open the game with a fake clock, so half a minute of dancing takes a moment. */
async function openFast(page, opts = {}) {
  await page.clock.install();
  await openApp(page, "move-makers", { seed: 5, ...opts });
  await watchTunes(page);
}
async function watchTunes(page) {
  await page.evaluate(() => {
    window.__tunes = [];
    const real = playMusic;
    playMusic = (o, f) => { window.__tunes.push(o.tune); return real(o, f); };
  });
}
/** Let the clock run until the moving part has ended (small steps, so promises between timers get their turn). */
async function danceOn(page, max = 90) {
  for (let s = 0; s < max * 2 && (await moving(page)); s++) await page.clock.runFor(500);
  expect(await moving(page), "the moving part comes to an end").toBe(false);
}

test.describe("with a real clock", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page, "move-makers", { seed: 5 });
    await watchTunes(page);
  });

  test("starts with Make some room!, spoken, then the first of 4 activities", async ({ page }) => {
    await expect(page.locator("#progress .dot")).toHaveCount(4);
    await expect(page.locator("#prompt")).toHaveText("Make some room!");
    await expect.poll(() => spoken(page)).toEqual(["Make some room!", "Stretch out your arms. Is there space all around you?"]);
    await expect(page.locator("#scene")).toHaveAttribute("aria-label", /standing and a child sitting/);
    await page.locator("#roomBtn").click();
    await expect(page.locator("#prompt")).toHaveText(/ like a /);
    await expect(go(page)).toBeVisible();
    await expect.poll(async () => (await spoken(page)).pop()).toMatch(/put me down/);
  });

  test("▶ never skips Make some room!: it answers it, and the first activity is still played", async ({ page }) => {
    await page.locator("#next").click();
    await expect(go(page)).toBeVisible();
    expect(await page.evaluate(() => [index, ready])).toEqual([0, true]);
  });

  test("opening the settings stops the dancing and the music", async ({ page }) => {
    await setDeck(page, [{ type: "move", k: "stomp" }]);
    await go(page).click();
    expect(await moving(page)).toBe(true);
    await toggleSettings(page);
    expect(await page.evaluate(() => [!!run, !!music])).toEqual([false, false]);
  });

  test("👍 tapped before the question was heard: it is said first, then the game goes on", async ({ page }) => {
    await page.evaluate(() => { newGame(); stopAudio(); window.__clips.length = 0; window.__spoken.length = 0; roomHeard = false; });
    await page.locator("#roomBtn").click();
    await expect.poll(() => spoken(page)).toContain("Make some room!");
    await expect(go(page)).toBeVisible();
    expect((await spoken(page))[0]).toBe("Make some room!");
  });

  test("Move like…: sitting and standing are both offered, in words and in the picture", async ({ page }) => {
    await setDeck(page, [{ type: "move", k: "stomp" }]);
    await page.locator("#sayBtn").click();
    await expect.poll(() => spoken(page)).toEqual(["Stomp like a bear!", "Stomp your feet, or sit and pat your knees!", "Tap the big green button. Then put me down, and move with me!"]);
    await expect(page.locator("#troupe > g")).toHaveCount(3);
    await expect(page.locator("#scene")).toHaveAttribute("aria-label", /bear.*standing.*sitting/);
  });

  test("a double tap on Go starts once and doesn't stop it again; ✋ Stop stops everything", async ({ page }) => {
    await setDeck(page, [{ type: "move", k: "flap" }]);
    await go(page).click();
    await clickThe(page, "#stopBtn");
    expect(await moving(page)).toBe(true);
    await expect(page.locator("#prompt")).toHaveText("Ready?");
    await page.waitForTimeout(1300);
    await page.locator("#stopBtn").click();
    expect(await page.evaluate(() => [!!run, !!music, states[0].solved])).toEqual([false, false, false]);
    await expect(go(page)).toBeVisible();
  });

  test("leaving the page (hidden) stops the music and the moving; a tap starts again", async ({ page }) => {
    await setDeck(page, [{ type: "move", k: "stretch" }]);
    await go(page).click();
    await expect.poll(() => page.evaluate(() => !!music), { timeout: 8000 }).toBe(true);
    await expect.poll(() => page.evaluate(() => ac.state)).toBe("running");
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(await page.evaluate(() => [!!run, !!music])).toEqual([false, false]);
    await expect.poll(() => page.evaluate(() => ac.state)).toBe("suspended");
    await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); });
    await go(page).click();
    await expect.poll(() => page.evaluate(() => ac.state)).toBe("running");
  });

  test("listening: the tune plays, then the question; notes are drawn as they sound", async ({ page }) => {
    await setDeck(page, [{ type: "listen", about: "pitch", answer: "high" }]);
    await expect(page.locator("#choices .choice")).toHaveCount(2);
    await page.locator("#sayBtn").click();
    await expect.poll(() => spoken(page)).toEqual(["Listen!"]);
    await expect.poll(() => page.locator("#notes .note").count(), { timeout: 8000 }).toBeGreaterThan(8);
    await expect.poll(() => spoken(page), { timeout: 8000 }).toEqual(["Listen!", "Is it high, or low?"]);
    expect(await tunes(page)).toEqual(["listen"]);
  });

  test("right on the first tap: a star and praise, the answer said, then everyone moves that way", async ({ page }) => {
    await setDeck(page, [{ type: "listen", about: "speed", answer: "fast" }, { type: "dance" }]);
    await choice(page, "fast").click();
    await expect(page.locator("#stars")).toHaveText("⭐ 1");
    await expect.poll(async () => (await spoken(page)).slice(1), { timeout: 8000 }).toEqual(["This one is fast!", "Put me down first!", "Now you! Wiggle your hands, nice and fast!"]);
    await expect(page.locator("#stopBtn")).toBeVisible();
    await expect(page.locator("#prompt")).toHaveText("Fast!");
    // ▶ always works at once
    await page.locator("#next").click();
    expect(await page.evaluate(() => [index, !!run, !!music])).toEqual([1, false, false]);
  });

  test("one wrong tap: wobble, Try again!, dimmed, the tune again; right on the retry still counts", async ({ page }) => {
    await setDeck(page, [{ type: "listen", about: "loud", answer: "quiet" }]);
    await choice(page, "loud").click();
    await expect(choice(page, "loud")).toHaveClass(/wobble/);
    await expect(choice(page, "loud")).toHaveClass(/tried/);
    await expect(page.locator("#msg")).toHaveText("Try again!");
    await expect.poll(() => spoken(page)).toEqual(["Try again!"]);
    await expect.poll(() => tunes(page)).toEqual(["listen"]);
    await page.waitForTimeout(TAP_GAP);
    await choice(page, "quiet").click();
    await expect(page.locator("#stars")).toHaveText("⭐ 1");
    await expect(page.locator("body")).not.toContainText(/wrong/i);
  });

  test("a double tap or mashing an answer counts once", async ({ page }) => {
    await setDeck(page, [{ type: "listen", about: "speed", answer: "slow" }], { level: "medium" });
    await choice(page, "fast").dblclick({ force: true });
    await page.evaluate(() => { for (let i = 0; i < 5; i++) { choose("fast"); choose("faster"); } });
    expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
    await page.waitForTimeout(TAP_GAP);
    await page.evaluate(() => { for (let i = 0; i < 4; i++) choose("slow"); });
    await expect(page.locator("#stars")).toHaveText("⭐ 1");
  });

  test("two wrong taps lock: the answer is shown and said, ◀ keeps it, Practise again replays just that one", async ({ page }) => {
    await setDeck(page, [{ type: "listen", about: "pitch", answer: "higher" }, { type: "listen", about: "speed", answer: "slow" }], { level: "medium" });
    // Clips play but don't end, so the answer stays up to be looked at (test clips are over in 5 ms).
    await page.evaluate(() => { HTMLMediaElement.prototype.play = function () { window.__clips.push(new URL(this.src).pathname); return Promise.resolve(); }; });
    await choice(page, "low").click();
    await page.waitForTimeout(TAP_GAP);
    await choice(page, "high").click();
    await expect(choice(page, "higher")).toHaveClass(/answer/);
    await expect(choice(page, "higher")).toHaveAttribute("aria-label", "climbing higher, the answer");
    await expect(page.locator("#msg")).toHaveText("Here it is! This one is climbing higher!");
    await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
    await expect.poll(() => spoken(page)).toContain("This one is climbing higher!");
    await page.locator("#next").click();
    await page.locator("#back").click();
    await expect(choice(page, "higher")).toHaveClass(/answer/);
    await choice(page, "higher").click();       // hear it again; nothing changes
    await expect(page.locator("#stars")).toHaveText("⭐ 0");
    await page.locator("#next").click();
    await choice(page, "slow").click();
    await page.locator("#next").click();
    await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
    await expect(page.locator("#stage .shield")).toHaveCount(0);
    await page.locator("#practise").click();
    expect(await page.evaluate(() => [deck.length, deck[0].answer, states[0].lost])).toEqual([1, "higher", false]);
    await choice(page, "higher").click();
    await page.locator("#next").click();
    await expect(page.locator("#stage .win .shield")).toBeVisible();
  });

  test("▶ never answers: skipping leaves it unanswered, no shield, nothing logged", async ({ page }) => {
    await setDeck(page, [{ type: "move", k: "flap" }]);
    await page.locator("#next").click();
    await expect(page.locator("#msg")).toHaveText("Let's practise!");
    await expect(page.locator("#stage .shield")).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("ll.plays"))).toBeNull();
  });

  test("Make a dance: cards fill the row in order, a tap takes one out, then Go appears", async ({ page }) => {
    await setDeck(page, [{ type: "dance" }]);
    const slots = page.locator("#row .slot");
    await expect(slots).toHaveCount(3);
    await expect(page.locator("#choices .move")).toHaveCount(5);
    for (const k of ["stomp", "flap"]) { await choice(page, k).click(); await page.waitForTimeout(TAP_GAP); }
    expect(await page.evaluate(() => states[0].row)).toEqual(["stomp", "flap"]);
    await expect(slots.nth(0)).toHaveAttribute("aria-label", "Stomp! Tap to take it out");
    await slots.nth(0).click();
    expect(await page.evaluate(() => states[0].row)).toEqual(["flap"]);
    for (const k of ["flap", "tiptoe"]) { await choice(page, k).click(); await page.waitForTimeout(TAP_GAP); }
    expect(await page.evaluate(() => states[0].row)).toEqual(["flap", "flap", "tiptoe"]); // the same move twice is a fine dance
    await expect(go(page)).toBeVisible();
    await expect(page.locator("#choices .move")).toHaveCount(0);
    await expect.poll(() => spoken(page)).toContain("Your dance is ready!");
    await slots.nth(2).click();
    await expect(page.locator("#choices .move")).toHaveCount(5);
  });

  test("Help me glows what to tap", async ({ page }) => {
    await setDeck(page, [{ type: "listen", about: "speed", answer: "slow" }, { type: "move", k: "flap" }, { type: "dance" }]);
    await page.locator("#hintBtn").click();
    await expect(choice(page, "slow")).toHaveClass(/hint/);
    await expect(page.locator(".hint")).toHaveCount(1);
    await page.locator("#next").click();
    await page.locator("#hintBtn").click();
    await expect(go(page)).toHaveClass(/hint/);
    await page.locator("#next").click();
    await page.locator("#hintBtn").click();
    await expect(page.locator("#choices .move.hint")).toHaveCount(1);
  });

  test("keyboard: digits tap pictures, arrows change activity, Up/Down move focus", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard is a desktop feature");
    await setDeck(page, [{ type: "dance" }, { type: "move", k: "flap" }]);
    await page.keyboard.press("2");
    expect(await page.evaluate(() => states[0].row)).toEqual(["flap"]);
    await page.keyboard.press("ArrowRight");
    expect(await page.evaluate(() => index)).toBe(1);
    await page.keyboard.press("ArrowDown");
    await expect(go(page)).toBeFocused();
    await page.keyboard.press("Enter");
    expect(await moving(page)).toBe(true);
    await page.keyboard.press("ArrowLeft");
    expect(await page.evaluate(() => [index, !!run])).toEqual([0, false]);
    await page.keyboard.press("Alt+ArrowRight");
    expect(await page.evaluate(() => index)).toBe(0);
  });

  test("swipe left goes on, swipe right goes back", async ({ page, isMobile }) => {
    test.skip(!isMobile, "touch only");
    await page.evaluate(() => { ready = true; });
    await swipe(page, -150);
    expect(await page.evaluate(() => index)).toBe(1);
    await swipe(page, 150);
    expect(await page.evaluate(() => index)).toBe(0);
  });

  test("settings: game, level and round size each start a new game; Esc closes", async ({ page }) => {
    const chip = (g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
    await toggleSettings(page);
    await chip("round", 6).click();
    await expect(page.locator("#progress .dot")).toHaveCount(6);
    for (const m of ["move", "listen", "freeze", "dance"]) {
      await chip("mode", m).click();
      expect(await page.evaluate((m) => deck.every((q) => q.type === m), m)).toBe(true);
      await expect(page.locator("#prompt")).toHaveText("Make some room!");
    }
    await chip("level", "medium").click();
    expect(await page.evaluate(() => [level, deck[0].size])).toEqual(["medium", 4]);
    await page.keyboard.press("Escape");
    await expect(page.locator("#setup")).not.toHaveClass(/open/);
  });

  test("no missing audio (404) during play in either voice", async ({ page }) => {
    const bad = [];
    page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
    await setDeck(page, [{ type: "move", k: "curl" }, { type: "listen", about: "loud", answer: "loud" }, { type: "dance" }]);
    await page.locator("#sayBtn").click();
    await toggleSettings(page);
    await page.locator("#voice").selectOption("boy");
    await page.keyboard.press("Escape");
    await page.locator("#next").click();
    await choice(page, "loud").click();
    await page.waitForTimeout(500);
    await page.locator("#next").click();
    await choice(page, "stretch").click();
    await page.waitForTimeout(300);
    const played = await playedClips(page);
    if (!(await page.evaluate(() => CLIPS_RECORDED))) expect(played).toEqual([]);
    else {
      expect(played.some((p) => p.includes("/audio-m/"))).toBe(true);
      expect(played.filter((p) => !clipExists(p))).toEqual([]);
    }
    expect(bad).toEqual([]);
  });

  // The arrows are fixed on screen; nothing a child taps may sit under them, even on small phones (C4, C5).
  for (const [w, h] of [[320, 568], [360, 740], [390, 844], [412, 915], [768, 1024], [1280, 720], [740, 360], [844, 390]]) {
    test(`at ${w}×${h} everything fits: no sideways scroll, nothing under ◀ ▶, 44 px targets`, async ({ page, isMobile }) => {
      test.skip(isMobile, "viewport set explicitly; run once");
      await page.setViewportSize({ width: w, height: h });
      const problems = [];
      const looks = [["room", { type: "move", k: "stomp" }], ["idle", { type: "move", k: "stomp" }], ["moving", { type: "move", k: "stretch" }], ["idle", { type: "listen", about: "pitch", answer: "low" }],
        ["idle", { type: "freeze" }], ["idle", { type: "dance" }], ["full", { type: "dance" }], ["moving", { type: "dance" }]];
      for (const [how, q] of looks) {
        await setDeck(page, [q], { level: "medium" });
        problems.push(...(await page.evaluate((how) => {
          if (how === "room") { ready = false; renderQuestion(); }
          if (deck[0].type === "dance" && how !== "idle") { states[0].row = ["stomp", "flap", "stretch", "curl"]; renderQuestion(); }
          if (how === "moving") startRun(() => {});
          const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
          const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          const seen = (e) => { const s = getComputedStyle(e); return s.visibility !== "hidden" && s.display !== "none"; };
          const tag = `${deck[0].type} ${how}`;
          const btns = [...document.querySelectorAll("#row .slot, #choices button, .buttons .btn, header a, header button")].filter(seen).map((e) => [e, e.getBoundingClientRect()]);
          const out = btns.filter(([, r]) => arrows.some((a) => hit(a, r)) || r.bottom > innerHeight || r.right > innerWidth || r.width < 44 || r.height < 44)
            .map(([e, r]) => `${tag}: ${e.id || e.className} ${Math.round(r.top)}-${Math.round(r.bottom)}`);
          btns.forEach(([a, r], i) => btns.slice(i + 1).forEach(([b, s]) => { if (hit(r, s)) out.push(`${tag}: ${a.id || a.className} on ${b.id || b.className}`); }));
          const p = document.getElementById("scene").getBoundingClientRect(), head = document.querySelector("header").getBoundingClientRect(), t = document.getElementById("prompt").getBoundingClientRect();
          if (t.top < head.bottom - 1) out.push(`${tag}: prompt under the header`);
          if (p.height < 80) out.push(`${tag}: picture only ${Math.round(p.height)} px high`);
          if (btns.some(([, r]) => hit(p, r))) out.push(`${tag}: a button on the picture`);
          if (document.documentElement.scrollWidth > innerWidth) out.push(`${tag}: sideways scroll`);
          return out;
        }, how)));
      }
      expect(problems).toEqual([]);
    });
  }

  test("no page area or card is pure white", async ({ page }) => {
    await setDeck(page, [{ type: "dance" }]);
    const white = await page.evaluate(() => [...document.querySelectorAll("body, body *")].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width * r.height >= 1600 && /^rgba?\(255, 255, 255(, 1)?\)$/.test(getComputedStyle(e).backgroundColor);
    }).map((e) => e.tagName + "#" + e.id + "." + e.className));
    expect(white).toEqual([]);
  });
});

test.describe("dancing right through (fast clock)", () => {
  test.describe.configure({ timeout: 90_000 }); // a minute of dancing, drawn frame by frame, takes a while on a busy machine
  test("Move like a bear: ready, stomp to the music, freeze, again, a big breath, a star", async ({ page }) => {
    await openFast(page);
    await setDeck(page, [{ type: "move", k: "stomp" }]);
    const t0 = await page.evaluate(() => Date.now());
    await clickThe(page, "#goBtn");
    await danceOn(page);
    const secs = await page.evaluate((t) => (Date.now() - t) / 1000, t0);
    expect(secs, "long enough to really move").toBeGreaterThan(20);
    await page.clock.runFor(1500);
    const said = await spoken(page);
    expect(said[0]).toBe("Ready?");
    expect(said.filter((s) => s === "And, freeze!")).toHaveLength(2);
    expect(said).toContain("Let's do it again!");
    expect(said).toContain("And rest. Big breath in, and out.");
    expect(await tunes(page)).toEqual(["stomp", "stomp"]);
    expect(await page.evaluate(() => states[0].solved)).toBe(true);
    await expect(page.locator("#stars")).toHaveText("⭐ 1");
    await expect(go(page)).toHaveAttribute("aria-label", "Move again");
    await clickThe(page, "#next");
    await expect(page.locator("#stage .win .shield")).toBeVisible();
    const log = await page.evaluate(() => JSON.parse(localStorage.getItem("ll.plays")));
    expect(Object.values(log.days)[0]["move-makers"]).toEqual({ rounds: 1, stars: 1 });
  });

  test("Freeze dance: the music stops each time before Freeze!, and starts again after it", async ({ page }) => {
    await openFast(page);
    await setDeck(page, [{ type: "freeze", tune: "party", stops: [8, 14, 10] }]);
    await clickThe(page, "#goBtn");
    await expect.poll(async () => { await page.clock.runFor(500); return page.locator("#scene.frozen").count(); }, { timeout: 15000 }).toBe(1);
    expect(await page.evaluate(() => !!music), "quiet while frozen").toBe(false);
    await expect(page.locator("#prompt")).toHaveText("Freeze!");
    await danceOn(page);
    await page.clock.runFor(1500);
    const said = await spoken(page);
    expect(said.filter((s) => s === "Freeze!")).toHaveLength(3);
    expect(said.filter((s) => s === "Dance!")).toHaveLength(3);
    expect(said).toContain("That was a freeze dance!");
    expect(await tunes(page)).toEqual(["party", "party", "party"]);
    expect(await page.evaluate(() => states[0].solved)).toBe(true);
  });

  test("Big freeze dance names an animal to freeze like", async ({ page }) => {
    await openFast(page);
    await setDeck(page, [{ type: "freeze" }], { level: "medium" });
    const likes = await page.evaluate(() => deck[0].likes.map((k) => moveOf(k).like));
    await clickThe(page, "#goBtn");
    await danceOn(page);
    expect((await spoken(page)).filter((s) => /^Freeze like/.test(s))).toEqual(likes);
  });

  test("Make a dance: the row is danced twice in order, then a bow; it can be danced again", async ({ page }) => {
    test.slow(); // two whole dances
    await openFast(page);
    await setDeck(page, [{ type: "dance" }]);
    await page.evaluate(() => { states[0].row = ["flap", "stomp", "stretch"]; renderQuestion(); });
    await clickThe(page, "#goBtn");
    await danceOn(page);
    expect(await tunes(page)).toEqual(["flap", "stomp", "stretch", "flap", "stomp", "stretch"]);
    expect(await spoken(page)).toContain("What a dance! Let's bow!");
    expect(await page.evaluate(() => [states[0].solved, states[0].row.length])).toEqual([true, 3]);
    await clickThe(page, "#goBtn");
    expect(await moving(page)).toBe(true);
    await danceOn(page);
    await expect(page.locator("#stars")).toHaveText("⭐ 1");
  });

  test("after a listening question the dancing ends by itself and the answer is still there", async ({ page }) => {
    await openFast(page);
    await setDeck(page, [{ type: "listen", about: "speed", answer: "faster" }], { level: "medium" });
    await page.evaluate(() => choose("faster"));
    await danceOn(page);
    await expect(choice(page, "faster")).toHaveClass(/done/);
    await expect(page.locator("#radio, #scene")).toHaveCount(1);
  });

  test("a clip that fails to play falls back to the device voice, and the dance still ends", async ({ page }) => {
    await openFast(page, { failClips: true });
    await setDeck(page, [{ type: "move", k: "flap" }]);
    await clickThe(page, "#goBtn");
    await danceOn(page);
    expect(await page.evaluate(() => window.__spoken.slice())).toContain("And, freeze!");
  });

  test("a hint appears by itself after a pause, not at once", async ({ page }) => {
    await openFast(page);
    await setDeck(page, [{ type: "listen", about: "loud", answer: "loud" }]);
    await page.clock.runFor(8000);
    await expect(page.locator(".hint")).toHaveCount(0);
    await page.clock.runFor(6500);
    await expect(choice(page, "loud")).toHaveClass(/hint/);
  });

  test("reduced motion: still poses that change every two beats or slower; otherwise they move", async ({ page }) => {
    await openFast(page);
    const count = () => page.evaluate(() => {
      const m = moveOf("stomp"), seen = new Set();
      for (let b = 0; b < 8; b += 0.05) seen.add(JSON.stringify(poseAt(m, "sit", b)));
      return seen.size;
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await count()).toBe(2);
    await setDeck(page, [{ type: "move", k: "balance" }]);
    await clickThe(page, "#goBtn");
    await danceOn(page);
    expect(await page.evaluate(() => states[0].solved)).toBe(true);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    expect(await count()).toBeGreaterThan(20);
  });
});
