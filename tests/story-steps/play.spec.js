// Browser play-through tests for Story Steps (golden rules R1–R15, C1–C9, A1–A6, V7).
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, swipe, toggleSettings, skipIntro } = require("../helpers");

/** Open a story from the shelf by its cover. */
async function open(page, id) {
  await page.waitForTimeout(TAP_GAP);
  await pic(page, id).click();
}
/** Jump to a question of a story (0, 1 or 2 in the order they come), its pages already read. */
async function ask(page, id, type) {
  await page.evaluate(([id, type]) => {
    stopAudio();
    start(id); shelf = false; opened = true;
    index = deck.findIndex((q) => q.type === type);
    states[index].step = deck[index].lead.length;
    tapLock = 0;
    renderQuestion();
    window.__clips.length = 0; window.__spoken.length = 0;
  }, [id, type]);
}
const pic = (page, v) => page.locator(`.pic[data-val="${v}"]`);
const face = (page, v) => page.locator(`.face[data-val="${v}"]`);
const next = (page) => page.locator("#next");
const st = (page) => page.evaluate(() => ({ ...states[index] }));
/** Names of the clips played so far. */
const names = async (page) => (await playedClips(page)).map((p) => p.split("/").pop().replace(".wav", ""));
const hush = (page) => page.evaluate(() => { window.__clips.length = 0; });

test.beforeEach(async ({ page }) => {
  await openApp(page, "story-steps", { seed: 5 });
});

test("starts on the shelf: five covers and Make a story, and the invitation is spoken", async ({ page }) => {
  await expect(page.locator(".pic.cover")).toHaveCount(6);
  await expect(page.locator("#prompt")).toHaveText("Pick a story!");
  await expect.poll(() => names(page)).toEqual(["pick-story"]);
  for (const c of await page.locator(".pic.cover").all()) expect(await c.getAttribute("aria-label")).toBeTruthy();
  await expect(page.locator("#back")).toBeDisabled();
});

test("a cover opens its story: the title, then the page is read; ▶ glows when it is done", async ({ page }) => {
  await open(page, "mitten");
  await expect(page.locator("#words")).toContainText("Sam");
  await expect(page.locator(".word")).toHaveCount(5);
  await expect(page.locator(".scene svg")).toHaveAttribute("aria-label", /Sam lost one red mitten/);
  await expect.poll(() => names(page)).toEqual(["pick-story", "t-mitten", "s-mitten-1"]);
  await expect(next(page)).toHaveClass(/hint/);
});

test("▶ on the shelf opens the next unread story", async ({ page }) => {
  await next(page).click();
  expect(await page.evaluate(() => [shelf, deck[0].story, pageNow()])).toEqual([false, "mitten", 0]);
});

test("a double tap on a cover opens it once and turns no pages", async ({ page }) => {
  await page.waitForTimeout(TAP_GAP);
  await pic(page, "puddle").dblclick();
  expect(await page.evaluate(() => [deck[0].story, index, states[0].step])).toEqual(["puddle", 0, 0]);
});

test("the words light up as the line is read, one at a time", async ({ page }) => {
  await page.evaluate(() => {
    WORD_TIMES.girl["s-mitten-1"] = [0, 0.4, 0.8, 1.1, 1.4];
    HTMLMediaElement.prototype.play = function () { return Promise.resolve(); }; // never ends by itself
    window.__t = 0;
    Object.defineProperty(player, "currentTime", { get: () => window.__t, set() {}, configurable: true });
    openStory("mitten"); opened = true; sayPrompt();
  });
  await expect(page.locator(".word.lit")).toHaveText(["Sam"]);
  await page.evaluate(() => { window.__t = 0.9; });
  await expect(page.locator(".word.lit")).toHaveText(["one"]);
  await page.evaluate(() => { window.__t = 1.5; });
  await expect(page.locator(".word.lit")).toHaveText(["mitten."]);
  await page.evaluate(() => stopAudio());
  await expect(page.locator(".word.lit")).toHaveCount(0);
});

test("tapping a word says it; the new word also says what it means", async ({ page }) => {
  await open(page, "mitten");
  await expect(next(page)).toHaveClass(/hint/);
  await hush(page);
  await page.locator('.word[data-w="red"]').click();
  await expect.poll(() => names(page)).toEqual(["w-red"]);
  await page.evaluate(() => { index = 2; states[2].step = 0; renderQuestion(); window.__clips.length = 0; });
  await expect(page.locator(".word.new")).toHaveText("snug");
  await page.locator(".word.new").click();
  await expect.poll(() => names(page)).toEqual(["w-snug", "new-mitten"]);
  await expect(page.locator("#msg")).toHaveText("Snug means warm and cozy and just right.");
});

test("the page with the new word explains it after reading", async ({ page }) => {
  await page.evaluate(() => { start("mitten"); shelf = false; opened = true; index = 2; renderQuestion(); window.__clips.length = 0; sayPrompt(); });
  await expect.poll(() => names(page), { timeout: 5000 }).toEqual(["s-mitten-4", "w-snug", "new-mitten"]);
  await expect(page.locator("#msg")).toHaveText("Snug means warm and cozy and just right.");
});

test("a whole story, played right: pages and questions in turn, three stars, the shield, a logged round, back to the shelf", async ({ page }) => {
  await open(page, "mitten");
  await next(page).click();
  await expect(page.locator("#prompt")).toHaveText("How does Sam feel?");
  await face(page, "sad").click();
  await expect(page.locator("#msg")).toHaveText(/^(Correct!|That's right!|You got it!|Well done!|.+!) Sam is sad\. The red mitten is gone\.$/);
  await next(page).click();
  await expect(page.locator("#words")).toContainText("box");
  await next(page).click();
  await expect(page.locator("#words")).toContainText("bed");
  await next(page).click();
  await expect(page.locator("#prompt")).toHaveText("What do you think happens next?");
  await pic(page, "g-dog").click();
  await expect(page.locator("#msg")).toHaveText("Good guess! Turn the page and see.");
  await next(page).click();
  await next(page).click();
  await expect(page.locator("#words")).toContainText("two mice");
  await next(page).click();
  await expect(page.locator("#prompt")).toHaveText("What happened first?");
  for (const [v, p] of [[0, "What happened next?"], [2, "What happened last?"], [4, "That's the whole story!"]]) {
    await page.waitForTimeout(TAP_GAP);
    await pic(page, v).click();
    await expect(page.locator("#prompt")).toHaveText(p);
  }
  await expect(page.locator("#stars")).toHaveText("⭐ 3");
  await expect(next(page)).toHaveAttribute("aria-label", "Finish");
  await next(page).click();
  await expect(page.locator("#msg")).toHaveText(/^You got 3 of 3! Here is your shield!/);
  await expect(page.locator(".win .shield")).toBeVisible();
  const log = JSON.parse(await page.evaluate(() => localStorage.getItem("ll.plays")));
  expect(Object.values(log.days)[0]["story-steps"]).toEqual({ rounds: 1, stars: 3 });
  await next(page).click();
  await expect(page.locator("#prompt")).toHaveText("Pick a story!");
  await expect(pic(page, "mitten").locator(".read")).toHaveCount(1);
  await expect(page.locator(".pic.next")).toHaveAttribute("data-val", "puddle");
});

test("any guess is a good guess: it counts at once and is never a miss", async ({ page }) => {
  for (const g of ["g-owl", "g-wolf", "g-loon"]) {
    await ask(page, "loon", "next");
    await pic(page, g).click();
    expect(await st(page)).toMatchObject({ solved: true, lost: false, tries: 0, pick: g });
    await expect(pic(page, g)).toHaveClass(/picked/);
    await expect(pic(page, g)).toHaveAttribute("aria-label", /your guess/);
    await expect.poll(() => names(page)).toEqual(["good-guess"]);
  }
});

test("R2 R4: a face that doesn't fit wobbles, names itself, says Try again and dims; right on the retry counts", async ({ page }) => {
  await ask(page, "mitten", "feel");
  await face(page, "happy").click();
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await expect(face(page, "happy")).toHaveClass(/tried/);
  await expect(face(page, "happy")).toHaveClass(/wobble/);
  expect(await st(page)).toMatchObject({ solved: false, lost: false, tries: 1 });
  await expect.poll(() => names(page)).toEqual(["f-happy", "try-again", "s-mitten-1"]); // the page that says why
  await page.waitForTimeout(TAP_GAP);
  await face(page, "sad").click();
  expect(await st(page)).toMatchObject({ solved: true, tries: 1 });
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect.poll(async () => (await names(page)).at(-1)).toBe("why-mitten");
});

test("R3 R5: two misses lock the feeling, show the face that fits and say why; going back it stays locked", async ({ page }) => {
  await ask(page, "mitten", "feel");
  await face(page, "happy").click();
  await page.waitForTimeout(TAP_GAP);
  await face(page, "surprised").click();
  expect(await st(page)).toMatchObject({ solved: false, lost: true });
  await expect(face(page, "sad")).toHaveClass(/answer/);
  await expect(face(page, "sad")).toHaveAttribute("aria-label", "sad, the answer");
  await expect(page.locator("#msg")).toHaveText("Sam is sad. The red mitten is gone.");
  await expect.poll(async () => (await names(page)).slice(-2)).toEqual(["here-it-is", "why-mitten"]);
  await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
  await next(page).click();
  await page.locator("#back").click();
  await expect(face(page, "sad")).toBeDisabled();
  await page.evaluate(() => { tapLock = 0; choose("sad"); });
  expect(await st(page)).toMatchObject({ solved: false, lost: true });
});

test("What happened first: two misses lock it, and the pictures stand in order and are read out", async ({ page }) => {
  await ask(page, "mitten", "order");
  await pic(page, 4).click();
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await expect(pic(page, 4)).toHaveClass(/tried/);
  await page.waitForTimeout(TAP_GAP);
  await pic(page, 0).click();
  await expect(pic(page, 0).locator(".n")).toHaveText("1");
  await expect(pic(page, 4)).not.toHaveClass(/tried/); // a new step: every picture left can be picked
  await page.waitForTimeout(TAP_GAP);
  await pic(page, 4).click();
  expect(await st(page)).toMatchObject({ solved: false, lost: true });
  expect(await page.locator(".pic").evaluateAll((e) => e.map((x) => x.dataset.val))).toEqual(["0", "2", "4"]);
  await expect(page.locator(".pic .n")).toHaveText(["1", "2", "3"]);
  await expect(page.locator(".pic").first()).toHaveAttribute("aria-label", /the answer/);
  await expect.poll(async () => (await names(page)).slice(-4)).toEqual(["here-it-is", "s-mitten-1", "s-mitten-3", "s-mitten-5"]);
});

test("R1: mashing counts once", async ({ page }) => {
  await ask(page, "mitten", "feel");
  await page.evaluate(() => { for (let i = 0; i < 6; i++) { choose("happy"); choose("surprised"); } });
  expect(await st(page)).toMatchObject({ tries: 1, lost: false });
  await ask(page, "mitten", "order");
  await page.evaluate(() => { choose(0); choose(2); choose(4); });
  expect(await st(page)).toMatchObject({ placed: [0], tries: 0 });
});

test("R6: ▶ through a whole story answers nothing: Let's practise, nothing logged", async ({ page }) => {
  await open(page, "seesaw");
  for (let i = 0; i < 8; i++) await next(page).click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
  await expect(page.locator(".shield")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("ll.plays"))).toBeNull();
});

test("R10 R14: one missed: Practise again reads the story up to it with no page left out, and getting it right earns the shield", async ({ page }) => {
  await page.evaluate(() => {
    start("bread"); shelf = false;
    states.forEach((s) => { s.solved = true; });
    states[1].solved = false; states[1].lost = true;
    index = 3; renderQuestion();
  });
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 2 of 3\. Let's practise again!/);
  await page.locator("#practise").click();
  expect(await page.evaluate(() => [deck.length, deck[0].type, pageNow()])).toEqual([1, "feel", 0]);
  const pages = await page.evaluate(() => deck[0].lead);
  expect(pages).toEqual(pages.map((_, i) => i));
  for (const _ of pages) await next(page).click();
  await face(page, "happy").click();
  await next(page).click();
  await expect(page.locator(".win .shield")).toBeVisible();
});

test("◀ turns pages back, and from the first page goes to the shelf", async ({ page }) => {
  await open(page, "loon");
  await next(page).click();
  await next(page).click();
  expect(await page.evaluate(() => pageNow())).toBe(1);
  await page.locator("#back").click();
  await expect(page.locator("#prompt")).toHaveText("How does Leo feel?");
  await page.locator("#back").click();
  expect(await page.evaluate(() => pageNow())).toBe(0);
  await page.locator("#back").click();
  await expect(page.locator("#prompt")).toHaveText("Pick a story!");
});

test("📚 goes back to the shelf from anywhere in a story", async ({ page }) => {
  await open(page, "loon");
  await next(page).click();
  await page.locator("#shelfBtn").click();
  await expect(page.locator(".pic.cover")).toHaveCount(6);
});

test("Make a story: who, where, what; then three pictures with their lines are read back, and it earns the shield", async ({ page }) => {
  await open(page, "make");
  await hush(page);
  await expect(page.locator("#prompt")).toHaveText("Who is in your story?");
  await expect(page.locator(".pic")).toHaveCount(4);
  await page.waitForTimeout(TAP_GAP);
  await pic(page, "moose").click();
  await expect(page.locator("#prompt")).toHaveText("Where did they go?");
  await expect.poll(() => names(page)).toEqual(["who-moose", "make-where"]);
  await page.waitForTimeout(TAP_GAP);
  await pic(page, "moon").click();
  await expect(page.locator("#prompt")).toHaveText("Then what happened?");
  await page.waitForTimeout(TAP_GAP);
  await hush(page);
  await pic(page, "ducks").click();
  await expect(page.locator("#prompt")).toHaveText("Here is your story!");
  await expect(page.locator(".row")).toHaveText(["Once there was a very shy moose.", "One day, our friend went to the moon.", "Then ten ducks came to dance. What a party!"]);
  await expect(page.locator(".row svg")).toHaveCount(3);
  await expect.poll(async () => (await names(page)).slice(0, 4)).toEqual(["my-story", "who-moose", "where-moon", "what-ducks"]);
  await expect(next(page)).toHaveClass(/hint/);
  await hush(page);
  await page.locator(".row").nth(1).click();
  await expect.poll(() => names(page)).toEqual(["where-moon"]);
  await next(page).click();
  await expect(page.locator(".win .shield")).toBeVisible();
});

test("Make a story: a double tap picks once; ◀ lets you pick again", async ({ page }) => {
  await open(page, "make");
  await page.waitForTimeout(TAP_GAP);
  await pic(page, "fox").dblclick();
  expect(await st(page)).toMatchObject({ step: 1, made: { who: "fox" } });
  await page.locator("#back").click();
  expect(await st(page)).toMatchObject({ step: 0, made: {} });
  await expect(page.locator("#prompt")).toHaveText("Who is in your story?");
});

test("I read it myself: the page waits, a word can be tapped, and 👂 reads it", async ({ page }) => {
  await toggleSettings(page);
  await page.locator('.chip[data-val="read"]').click();
  await page.locator("h1").click();
  await hush(page);
  await open(page, "mitten");
  await expect.poll(() => names(page)).toEqual(["t-mitten", "you-read"]);
  await expect(page.locator("#msg")).toHaveText("Can you read it? Tap a word to hear it.");
  await expect(page.locator("#sayBtn")).toHaveAttribute("aria-label", "Hear it");
  await expect(page.locator("#sayBtn")).toContainText("👂");
  await hush(page);
  await page.locator("#sayBtn").click();
  await expect.poll(() => names(page)).toEqual(["s-mitten-1"]);
  await next(page).click(); // the question is still spoken
  await expect.poll(async () => (await names(page)).at(-1)).toBe("ask-mitten");
  await expect(page.locator("#sayBtn")).toHaveAttribute("aria-label", "Say it");
  await hush(page);
  await next(page).click(); // the next page is quiet: the child reads
  await page.waitForTimeout(200);
  expect(await names(page)).toEqual([]);
});

test("💡 lights the answer; on a page it lights ▶", async ({ page }) => {
  await ask(page, "mitten", "feel");
  await page.locator("#hintBtn").click();
  await expect(face(page, "sad")).toHaveClass(/hint/);
  await ask(page, "mitten", "order");
  await page.locator("#hintBtn").click();
  await expect(pic(page, 0)).toHaveClass(/hint/);
  await ask(page, "mitten", "next");
  await page.locator("#hintBtn").click();
  await expect(page.locator(".pic.hint")).toHaveCount(0); // a guess has no answer to show
  await page.evaluate(() => { states[index].step = 0; renderQuestion(); });
  await page.locator("#hintBtn").click();
  await expect(next(page)).toHaveClass(/hint/);
  await expect(page.locator("#msg")).toHaveText("Tap the arrow to turn the page.");
});

test("a hint appears by itself after 10 seconds, not before", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await ask(page, "mitten", "feel");
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.fastForward(10_500);
  await expect(face(page, "sad")).toHaveClass(/hint/);
});

test("keyboard: arrows turn pages and move between choices, Enter picks, numbers pick, Esc closes settings", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("ArrowDown");
  await expect(pic(page, "mitten")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => [shelf, deck[0].story])).toEqual([false, "puddle"]);
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".word").first()).toBeFocused();
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => pageNow())).toBe(1);
  await page.keyboard.press("ArrowRight");
  const i = await page.evaluate(() => deck[0].opts.indexOf("surprised"));
  await page.keyboard.press(String(i + 1));
  expect(await st(page)).toMatchObject({ solved: true });
  await page.keyboard.press("ArrowLeft");
  expect(await page.evaluate(() => pageNow())).toBe(1);
  await page.keyboard.press("Alt+ArrowRight"); // browser shortcuts don't play
  expect(await page.evaluate(() => pageNow())).toBe(1);
  await toggleSettings(page);
  await expect(page.locator("#setup")).toHaveClass(/open/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
});

test("swipe turns the pages", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await open(page, "loon");
  await swipe(page, -150);
  await expect(page.locator("#prompt")).toHaveText("How does Leo feel?");
  await swipe(page, 150);
  expect(await page.evaluate(() => pageNow())).toBe(0);
});

test("settings: a new level starts a new game at the shelf", async ({ page }) => {
  await open(page, "loon");
  await toggleSettings(page);
  await page.locator('.chip[data-val="hard"]').click();
  await expect(page.locator("#prompt")).toHaveText("Pick a story!");
  expect(await page.evaluate(() => [level, index, states.every((s) => !s.solved)])).toEqual(["hard", 0, true]);
});

for (const id of ["mitten", "puddle", "loon", "seesaw", "bread"]) {
  test(`no missing audio (404) in "${id}", in either voice`, async ({ page }) => {
    const bad = [];
    page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
    for (const v of ["girl", "boy"]) {
      await page.evaluate(([id, v]) => {
        document.getElementById("voice").value = v;
        start(id); shelf = false;
        deck.forEach((q, i) => {
          index = i;
          q.lead.forEach((_, k) => { states[i].step = k; opened = i + k > 0; for (const c of pageClips(pageNow(), true)) if (c && c !== "sfx-loon") playOne(c, () => {}); });
          states[i].step = q.lead.length;
          for (const c of promptClips(q, states[i])) playOne(c, () => {});
          states[i].lost = true;
          for (const c of promptClips(q, states[i])) playOne(c, () => {});
          states[i].lost = false;
        });
        for (const w of storyOf(deck[0]).pages.flatMap((p) => wordsOf(p.t))) playOne("w-" + wordKey(w), () => {});
      }, [id, v]);
    }
    const played = await playedClips(page);
    expect(played.length).toBeGreaterThan(60);
    expect(played.some((p) => p.includes("/audio-m/"))).toBe(true);
    expect([...new Set(played.filter((p) => !clipExists(p)))]).toEqual([]);
    expect(bad).toEqual([]);
  });
}

test("a clip that fails to play falls back to the device voice", async ({ page }) => {
  await openApp(page, "story-steps", { seed: 5, failClips: true });
  await page.evaluate(() => { CLIPS_RECORDED = true; stopAudio(); start("mitten"); shelf = false; renderQuestion(); window.__spoken.length = 0; });
  await page.locator('.word[data-w="red"]').click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["red"]);
});

// C4/C5: everything fits one screen, nothing sideways, nothing under the fixed ◀ ▶, targets at least 44 px.
for (const [w, h] of [[320, 568], [568, 320], [360, 740], [412, 915], [600, 960], [1280, 720], [667, 375], [844, 390]]) {
  test(`at ${w}×${h} everything fits and nothing a child taps sits under ◀ ▶`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const problems = await page.evaluate(async () => {
      const out = [];
      const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      const check = async (tag) => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const seen = (e) => { const r = e.getBoundingClientRect(); return r.width && r.height; };
        const taps = [...document.querySelectorAll("#stage button, .word, .face, .buttons .btn, .arrow")].filter(seen);
        const all = [...taps, ...[...document.querySelectorAll(".scene, #prompt, #msg, .name, .row span, .row svg")].filter(seen)];
        if (document.documentElement.scrollWidth > innerWidth) out.push(`${tag}: sideways scroll`);
        for (const e of all) {
          const r = e.getBoundingClientRect(), n = `${tag}: ${e.id || e.className.baseVal || e.className} ${(e.textContent || "").slice(0, 20)} ${[r.left, r.top, r.width, r.height].map(Math.round)}`;
          if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push(`${n} off screen`);
          if (taps.includes(e) && (r.width < 43.5 || r.height < 43.5)) out.push(`${n} small`);
          if (e.scrollWidth > e.clientWidth + 1 && e.matches(".name, .word, .face, .row")) out.push(`${n} text cut`);
          if (e.matches(".row") && e.scrollHeight > e.clientHeight + 1) out.push(`${n} text cut`);
        }
        taps.forEach((a, i) => taps.slice(i + 1).forEach((b) => {
          if (hit(a.getBoundingClientRect(), b.getBoundingClientRect())) out.push(`${tag}: ${a.id || a.className} over ${b.id || b.className}`);
        }));
        const msg = document.getElementById("msg").getBoundingClientRect(), stage = document.getElementById("stage").getBoundingClientRect();
        if (msg.height && document.getElementById("msg").textContent) for (const t of taps) if (hit(msg, t.getBoundingClientRect())) out.push(`${tag}: message over ${t.id || t.className}`);
        if (stage.height < 100) out.push(`${tag}: picture only ${Math.round(stage.height)} high`);
      };
      openShelf(); await check("shelf");
      shelf = false;
      for (const l of ["easy", "medium", "hard"]) for (const s of STORIES) {
        level = l;
        start(s.id);
        for (let i = 0; i < deck.length; i++) {
          if (l !== "easy" && ["feel", "next"].includes(deck[i].type)) continue; // the same on every level
          index = i;
          for (let k = 0; k <= deck[i].lead.length; k++) {
            states[i].step = k; renderQuestion();
            if (pageNow() === s.word.page) document.getElementById("msg").textContent = s.word.say;
            if (k === deck[i].lead.length && deck[i].type !== "feel") document.getElementById("msg").textContent = PHRASES["good-guess"];
            await check(`${s.id} ${i}.${k}`);
          }
          states[i].lost = true; renderQuestion(); await check(`${s.id} ${i} locked`);
          if (deck[i].type === "feel") { states[i].lost = false; states[i].solved = true; renderQuestion(); document.getElementById("msg").textContent = `${PRAISE[1]} ${s.feel.why}`; await check(`${s.id} ${i} right`); }
          if (deck[i].type === "cause") { states[i].lost = false; states[i].solved = true; renderQuestion(); document.getElementById("msg").textContent = PRAISE[4]; await check(`${s.id} why right`); }
        }
      }
      start("make"); index = 0;
      renderQuestion(); await check("make who");
      for (const [a, b, c] of [["hero", "hill", "dragon"], ["moose", "library", "balloon"]]) {
        states[0] = { ...freshState(), made: { who: a, where: b, what: c }, step: 3, solved: true };
        renderQuestion(); await check(`made ${c}`);
      }
      return [...new Set(out)].slice(0, 25);
    });
    expect(problems).toEqual([]);
  });
}
