// Browser play-through tests for Pattern Parade (golden rules R1–R15, C, V, A; T2 and T3).
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, swipe, toggleSettings, skipIntro } = require("../helpers");

const current = (page) =>
  page.evaluate(() => (index >= deck.length ? null : { index, type: deck[index].type, answer: deck[index].answer && deck[index].answer.k }));

/** Replace the round with fixed questions, e.g. [{ type: "next", core: "AB", skin: "colour", keys: ["red", "blue"] }]. */
async function setDeck(page, qs) {
  await page.evaluate((qs) => {
    stopAudio();
    deck = qs.map((q) => buildQuestion({ core: "AB", skin: "colour", keys: ["red", "blue"], ...q }));
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
    window.__sfx = [];
  }, qs);
}

/** What the game said, in order: the text of every clip played, then device-voice speech. */
const spoken = (page) =>
  page.evaluate(() => [
    ...window.__clips.map((p) => clipText(decodeURIComponent(p).split("/").pop().replace(/\.wav$/, ""))),
    ...window.__spoken,
  ]);
/** Clap/stomp/drum sounds the game made (Web Audio), in order. */
const sfx = (page) => page.evaluate(() => window.__sfx.slice());
/** Stop what is playing and forget what was said so far. */
const quiet = (page) => page.evaluate(() => { stopAudio(); window.__clips.length = 0; window.__spoken.length = 0; window.__sfx.length = 0; });
const choice = (page, k) => page.locator(`#choices .choice[data-k="${k}"]`);
const bead = (page, i) => page.locator(`#strip .bead[data-i="${i}"]`);
const slots = (page) => page.locator("#make .bead");

test.beforeEach(async ({ page }) => {
  await openApp(page, "pattern-parade", { seed: 5 });
  // record the made sounds (Web Audio) the way __clips records clips
  await page.evaluate(() => {
    window.__sfx = [];
    const real = playSfx;
    playSfx = (k) => { window.__sfx.push(k); return real(k); };
  });
});

test("starts a 5-question mixed round: a pattern of 6 with a prompt, spoken", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(5);
  await expect(page.locator("#strip .bead")).toHaveCount(6);
  await expect(page.locator("#back")).toBeDisabled();
  const q = await current(page);
  const text = { next: "What comes next?", missing: "What's missing?", sounds: "Make it with sounds!", core: "Find the part that repeats!" }[q.type];
  await expect(page.locator("#prompt")).toHaveText(text);
  await expect.poll(() => spoken(page)).toContain(text);
});

test("What comes next?: the pattern is read, then the question; the gap is last", async ({ page }) => {
  await setDeck(page, [{ type: "next", keys: ["red", "blue"] }]);
  await expect(page.locator("#strip .gap")).toHaveCount(1);
  await expect(bead(page, 5)).toHaveClass(/gap/);
  await expect(page.locator("#choices .choice")).toHaveCount(3);
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["red", "blue", "red", "blue", "red", "What comes next?"]);
});

test("right on the first tap: filled in, a star, praise, then the pattern read back in its parts", async ({ page }) => {
  await setDeck(page, [{ type: "next", core: "AAB", skin: "shape", keys: ["circle", "star"] }, { type: "next" }]);
  await choice(page, "star").click();
  await expect(choice(page, "star")).toHaveClass(/done/);
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#progress .dot.on")).toHaveCount(1);
  await expect(bead(page, 5)).toHaveClass(/filled/);
  await expect(bead(page, 5)).toHaveAttribute("aria-label", "star");
  // the part that repeats is shown: the second repeat is shaded (golden rule A7: not by colour alone, it is said too)
  await expect(page.locator("#strip .bead.rep")).toHaveCount(3);
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(["circle", "circle", "star", "circle", "circle", "star"]);
  expect(await page.evaluate(() => PRAISE.includes(document.getElementById("msg").textContent))).toBe(true);
});

test("one wrong tap: wobble, Try again!, dimmed; right on the retry still counts", async ({ page }) => {
  await setDeck(page, [{ type: "missing", keys: ["yellow", "blue"], gap: 2 }]);
  const wrong = await page.evaluate(() => deck[0].choices.find((c) => c.k !== "yellow").k);
  await choice(page, wrong).click();
  await expect(choice(page, wrong)).toHaveClass(/wobble/);
  await expect(choice(page, wrong)).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  // then the clue: the pattern again, with a pause at the gap
  await expect.poll(() => spoken(page)).toEqual(["Try again!", "yellow", "blue", "blue", "yellow", "blue"]);
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "yellow").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("body")).not.toContainText(/wrong/i);
});

test("a double tap or mashing a wrong answer counts once (no lock)", async ({ page }) => {
  await setDeck(page, [{ type: "next", keys: ["red", "blue"] }]);
  const wrong = await page.evaluate(() => deck[0].choices.find((c) => c.k !== "blue").k);
  await choice(page, wrong).dblclick();
  await page.evaluate((k) => { for (let i = 0; i < 5; i++) choose(k); }, wrong);
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  // mashing the right one after the gap counts once too
  await page.waitForTimeout(TAP_GAP);
  await page.evaluate(() => { for (let i = 0; i < 4; i++) choose("blue"); });
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("two wrong taps lock: the answer is shown and said, ◀ keeps it locked, Practise again replays it", async ({ page }) => {
  await setDeck(page, [{ type: "next", skin: "sound", keys: ["clap", "stomp"] }, { type: "next" }]);
  await choice(page, "drum").click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "clap").click();
  await expect(choice(page, "stomp")).toHaveClass(/answer/);
  await expect(choice(page, "stomp")).toHaveAttribute("aria-label", "stomp, the answer");
  await expect(bead(page, 5)).toHaveClass(/revealed/);
  await expect(page.locator("#msg")).toHaveText("Here it is! Stomp!");
  await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
  await expect.poll(() => spoken(page)).toEqual(["Try again!", "Here it is!", "stomp"]);
  await expect.poll(() => sfx(page)).toContain("stomp");
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "stomp").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(choice(page, "stomp")).toHaveClass(/answer/);
  await choice(page, "stomp").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await page.locator("#next").click();
  await choice(page, "blue").click();
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await expect(page.locator("#stage .shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(1);
  expect(await page.evaluate(() => [deck[0].skin, deck[0].answer.k])).toEqual(["sound", "stomp"]);
  await choice(page, "stomp").click();
  await page.locator("#next").click();
  await expect(page.locator("#stage .win .shield")).toBeVisible();
});

test("▶ never answers: skipping leaves it unanswered, Let's practise, no shield, nothing logged", async ({ page }) => {
  await setDeck(page, [{ type: "next" }]);
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
  await expect(page.locator("#stage .shield")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("ll.plays"))).toBeNull();
});

test("Make it with sounds: the first part is given, right sounds fill the rest, a wrong one only wobbles", async ({ page }) => {
  await setDeck(page, [{ type: "sounds", core: "AB", skin: "shape", keys: ["square", "heart"], sounds: ["clap", "stomp"] }]);
  await expect(page.locator("#prompt")).toHaveText("Make it with sounds!");
  await expect(slots(page)).toHaveCount(6);
  await expect(page.locator("#make .bead.given")).toHaveCount(2);
  await expect(page.locator("#choices .choice")).toHaveCount(2);
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["Make it with sounds!", "square", "heart"]);
  await expect.poll(() => sfx(page)).toEqual(["clap", "stomp"]);
  await quiet(page);

  await choice(page, "clap").click();               // slot 2 (a square): clap
  await expect(page.locator("#make .bead.made")).toHaveCount(1);
  await choice(page, "clap").click();               // slot 3 is a heart: not a clap
  await expect(choice(page, "clap")).toHaveClass(/wobble/);
  await expect(page.locator("#make .bead.made")).toHaveCount(1);
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await expect.poll(() => spoken(page)).toEqual(["Try again!", "heart"]);
  for (const k of ["stomp", "clap", "stomp"]) await choice(page, k).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  expect(await page.evaluate(() => [states[0].solved, states[0].lost])).toEqual([true, false]);
  await expect.poll(async () => (await spoken(page)).slice(-1)).toEqual(["Same pattern!"]);
  // the whole pattern is played back as sounds
  await expect.poll(async () => (await sfx(page)).slice(-6)).toEqual(["clap", "stomp", "clap", "stomp", "clap", "stomp"]);
  // done: no more sounds are placed
  await choice(page, "clap").click();
  await expect(page.locator("#make .bead.made")).toHaveCount(4);
});

test("Find the part that repeats: the row is read, three parts to choose from, none of them a gap", async ({ page }) => {
  await setDeck(page, [{ type: "core", core: "AAB", keys: ["red", "blue"] }]);
  await expect(page.locator("#prompt")).toHaveText("Find the part that repeats!");
  await expect(page.locator("#strip .bead")).toHaveCount(6);
  await expect(page.locator("#strip .gap")).toHaveCount(0);
  await expect(page.locator("#choices .choice")).toHaveCount(3);
  await expect(choice(page, "AAB")).toHaveAttribute("aria-label", "red, red, blue");
  await expect(choice(page, "AAB").locator(".bit")).toHaveCount(3);
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["red", "red", "blue", "red", "red", "blue", "Find the part that repeats!"]);
});

test("Find the part that repeats: the right part slides along the row and fits each time", async ({ page }) => {
  await setDeck(page, [{ type: "core", core: "AB", keys: ["yellow", "blue"] }, { type: "next" }]);
  await page.evaluate(() => {
    window.__at = [];
    new MutationObserver(() => {
      const f = document.querySelector("#strip .frame"), a = f && f.style.getPropertyValue("--at");
      if (a && __at.at(-1) !== a) __at.push(a);
    }).observe(document.getElementById("stage"), { subtree: true, childList: true, attributes: true });
  });
  await choice(page, "AB").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(choice(page, "AB")).toHaveClass(/done/);
  await expect(page.locator("#msg")).toHaveText(/ This is the part that repeats!$/);
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual(
    ["This is the part that repeats!", "yellow", "blue", "yellow", "blue", "yellow", "blue", "It fits every time!"]);
  expect(await page.evaluate(() => __at)).toEqual(["0", "1", "2"]);
  // the frame ends exactly on the last repeat
  await page.waitForTimeout(600);
  const over = await page.evaluate(() => {
    const f = document.querySelector(".frame").getBoundingClientRect();
    return [...document.querySelectorAll("#strip .bead")].map((b) => b.getBoundingClientRect()).map((b) => b.left >= f.left && b.right <= f.right);
  });
  expect(over).toEqual([false, false, false, false, true, true]);
});

test("Find the part that repeats: one retry, then it locks, shows the part and stays locked", async ({ page }) => {
  await setDeck(page, [{ type: "core", core: "ABB", skin: "shape", keys: ["star", "circle"] }, { type: "next" }]);
  await choice(page, "AB").dblclick();
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await expect(choice(page, "AB")).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "AAB").click();
  await expect(choice(page, "ABB")).toHaveClass(/answer/);
  await expect(choice(page, "ABB")).toHaveAttribute("aria-label", "star, circle, circle, the answer");
  await expect(page.locator("#msg")).toHaveText("Here it is! This is the part that repeats!");
  await expect(page.locator("#strip .frame")).toHaveCount(1);
  await page.locator("#next").click();
  await expect(page.locator("#choices")).not.toHaveClass(/parts/);
  await page.locator("#back").click();
  await choice(page, "ABB").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
});

test("Find the part that repeats: Help me glows the part and reads the row with a pause after each repeat", async ({ page }) => {
  await setDeck(page, [{ type: "core", core: "ABC", keys: ["red", "blue", "yellow"] }]);
  await page.locator("#hintBtn").click();
  await expect(choice(page, "ABC")).toHaveClass(/hint/);
  await expect(page.locator("#strip .frame")).toHaveCount(0); // the clue never gives the frame away
  await expect.poll(() => spoken(page)).toEqual(["red", "blue", "yellow", "red", "blue", "yellow", "Find the part that repeats!"]);
});

test("tapping a bead says its name; a sound bead plays its sound", async ({ page }) => {
  await setDeck(page, [{ type: "next", skin: "colour", keys: ["green", "yellow"] }, { type: "next", skin: "sound", keys: ["drum", "clap"] }]);
  await bead(page, 1).click();
  await expect.poll(() => spoken(page)).toEqual(["yellow"]);
  await expect(bead(page, 1)).toHaveAttribute("aria-label", "yellow");
  await page.locator("#next").click();
  await quiet(page);
  await bead(page, 0).click();
  await expect.poll(() => sfx(page)).toEqual(["drum"]);
});

test("Help me glows the right answer and reads the pattern", async ({ page }) => {
  await setDeck(page, [{ type: "next", keys: ["red", "blue"] }]);
  await page.locator("#hintBtn").click();
  await expect(page.locator("#choices .choice.hint")).toHaveCount(1);
  await expect(choice(page, "blue")).toHaveClass(/hint/);
  await expect.poll(() => spoken(page)).toContain("What comes next?");
});

test("Help me in Make it with sounds points at the next sound and says what it is for", async ({ page }) => {
  await setDeck(page, [{ type: "sounds", core: "AB", skin: "colour", keys: ["red", "blue"], sounds: ["drum", "clap"] }]);
  await page.locator("#hintBtn").click();
  await expect(choice(page, "drum")).toHaveClass(/hint/);
  await expect.poll(() => spoken(page)).toEqual(["red"]);
  await expect.poll(() => sfx(page)).toEqual(["drum"]);
});

test("a hint appears by itself after a pause, not at once", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await expect(page.locator(".choice.hint")).toHaveCount(0);
  await page.clock.fastForward(5_000);
  await expect(page.locator(".choice.hint")).toHaveCount(0);
  await page.clock.fastForward(5_500);
  await expect(page.locator(".choice.hint")).toHaveCount(1);
});

test("finishing a full round all right shows the shield; Play again restarts", async ({ page }) => {
  test.slow();
  for (let i = 0; i < 5; i++) {
    const q = await page.evaluate(() => {
      const q = deck[index];
      return q.type === "sounds" ? { sounds: q.soundSeq.slice(q.given).map((s) => s.k) } : { answer: q.answer.k };
    });
    if (q.answer) await choice(page, q.answer).click();
    else for (const k of q.sounds) await choice(page, k).click();
    await expect(page.locator("#stars")).toHaveText(`⭐ ${i + 1}`);
    await page.locator("#next").click();
  }
  await expect(page.locator("#msg")).toHaveText(/^You got 5 of 5! Here is your shield!/);
  await expect(page.locator("#stage .win .shield")).toBeVisible();
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Play again");
  await expect(page.locator("#sayBtn")).toBeDisabled();
  await expect.poll(() => spoken(page)).toContain("You got them all! Here is your shield!");
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("ll.plays")));
  expect(Object.values(log.days)[0]["pattern-parade"]).toEqual({ rounds: 1, stars: 5 });
  await page.locator("#next").click();
  expect((await current(page)).index).toBe(0);
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
});

test("keyboard: digits pick a choice, arrows move between questions, Up/Down move focus", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [{ type: "next", keys: ["red", "blue"] }, { type: "next" }]);
  const pos = await page.evaluate(() => deck[0].choices.findIndex((c) => c.k === "blue") + 1);
  await page.keyboard.press(String(pos));
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  expect((await current(page)).index).toBe(1);
  await page.keyboard.press("ArrowLeft");
  expect((await current(page)).index).toBe(0);
  await page.keyboard.press("ArrowDown");
  await expect(bead(page, 0)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(page.locator("#choices .choice").last()).toBeFocused();
  // browser shortcuts don't move or answer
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
  const chip = (g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
  await toggleSettings(page);
  await chip("round", 8).click();
  await expect(page.locator("#progress .dot")).toHaveCount(8);
  await expect(chip("round", 8)).toHaveAttribute("aria-pressed", "true");
  await chip("mode", "sounds").click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "sounds"))).toBe(true);
  await expect(page.locator("#make")).toBeVisible();
  await chip("mode", "missing").click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "missing"))).toBe(true);
  await expect(page.locator("#make")).toBeHidden();
  await chip("level", "medium").click();
  expect(await page.evaluate(() => level)).toBe("medium");
  await chip("level", "easy").click();
  expect(await page.evaluate(() => deck.every((q) => ["AB", "AAB"].includes(q.core)))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
});

test("no missing audio (404) during play in either voice", async ({ page }) => {
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await setDeck(page, [
    { type: "next", skin: "shape", keys: ["triangle", "circle"] },
    { type: "missing", core: "ABC", skin: "colour", keys: ["red", "blue", "yellow"], gap: 0 },
    { type: "sounds", core: "AAB", skin: "colour", keys: ["green", "blue"], sounds: ["clap", "drum"] },
  ]);
  const wrong = await page.evaluate(() => deck[0].choices.find((c) => c.k !== "circle").k);
  await choice(page, wrong).click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "circle").click();
  await toggleSettings(page);
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await page.locator("#next").click();
  await choice(page, "blue").click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "yellow").click();
  await page.waitForTimeout(TAP_GAP);
  await page.locator("#next").click();
  await choice(page, "drum").click();
  await page.waitForTimeout(300);
  const played = await playedClips(page);
  if (!(await page.evaluate(() => CLIPS_RECORDED))) expect(played).toEqual([]);
  else {
    expect(played.some((p) => p.includes("/audio-m/"))).toBe(true);
    expect(played.filter((p) => !clipExists(p))).toEqual([]);
  }
  expect(bad).toEqual([]);
  expect((await spoken(page)).length).toBeGreaterThan(3);
});

test("with recorded clips, the built-in voices play the right files from audio/ and audio-m/", async ({ page }) => {
  await page.evaluate(() => { CLIPS_RECORDED = true; });
  await setDeck(page, [{ type: "missing", keys: ["red", "blue"], gap: 1 }]);
  await page.locator("#sayBtn").click();
  await expect.poll(() => playedClips(page)).toEqual(
    ["item-red", "item-red", "item-blue", "item-red", "item-blue", "whats-missing"].map((n) => `/apps/pattern-parade/audio/${n}.wav`)
  );
  await toggleSettings(page);
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await expect.poll(() => playedClips(page)).toContain("/apps/pattern-parade/audio-m/whats-missing.wav");
  await page.evaluate(() => { window.__clips.length = 0; });
  await bead(page, 0).click();
  await expect.poll(() => playedClips(page)).toEqual(["/apps/pattern-parade/audio-m/item-red.wav"]);
});

test("a clip that fails to play falls back to the device voice", async ({ page }) => {
  await openApp(page, "pattern-parade", { seed: 5, failClips: true });
  await page.evaluate(() => { CLIPS_RECORDED = true; });
  await setDeck(page, [{ type: "next", keys: ["green", "yellow"] }]);
  await bead(page, 0).click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["green"]);
  expect(await playedClips(page)).toEqual(["/apps/pattern-parade/audio/item-green.wav"]);
});

// The ◀ ▶ arrows are fixed on screen; nothing a child taps may sit under them, even on small phones (C4, C5).
for (const [w, h] of [[320, 568], [360, 740], [412, 915], [1280, 720], [740, 360]]) {
  test(`at ${w}×${h} everything fits: no sideways scroll, nothing under ◀ ▶, 44 px targets`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const problems = [];
    for (const q of [{ type: "next", core: "ABC", keys: ["red", "blue", "yellow"] }, { type: "sounds", core: "ABC", skin: "shape", keys: ["star", "heart", "circle"], sounds: ["clap", "stomp", "drum"] },
      { type: "core", core: "ABC", keys: ["red", "blue", "yellow"] }, { type: "core", core: "AAB", skin: "sound", keys: ["clap", "drum"], solved: true }]) {
      await setDeck(page, [q]);
      if (q.solved) await page.evaluate(() => { states[0].solved = true; renderQuestion(); });
      problems.push(...(await page.evaluate(() => {
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const out = [...document.querySelectorAll("#strip .bead, #make .bead, #choices button, .buttons .btn, header a, header button")]
          .map((e) => [e, e.getBoundingClientRect()])
          .filter(([, r]) => arrows.some((a) => hit(a, r)) || r.bottom > innerHeight || r.right > innerWidth || r.width < 44 || r.height < 44)
          .map(([e]) => `${deck[0].type}: ${e.id || e.className} ${e.getAttribute("aria-label")}`);
        if (document.documentElement.scrollWidth > innerWidth) out.push(`sideways scroll ${document.documentElement.scrollWidth}`);
        return out;
      })));
    }
    expect(problems).toEqual([]);
  });
}

test("no page area or card is pure white, in day or evening colours", async ({ page }) => {
  for (const m of ["off", "on"]) {
    await page.evaluate((m) => setEvening(m), m);
    const white = await page.evaluate(() => [...document.querySelectorAll("body, body *")].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width * r.height >= 1600 && /^rgba?\(255, 255, 255(, 1)?\)$/.test(getComputedStyle(e).backgroundColor);
    }).map((e) => e.tagName + "#" + e.id + "." + e.className));
    expect(white).toEqual([]);
  }
});
