// Browser play-through tests for Nature Keepers: is it alive, pond keeper, where do I live, what do both have.
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, swipe, toggleSettings, skipIntro } = require("../helpers");

async function setDeck(page, qs) {
  await page.evaluate((qs) => {
    stopAudio();
    deck = qs;
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
  }, qs);
}
/** Names of the clips played so far, in order. */
const said = async (page) => (await playedClips(page)).map((p) => p.split("/").pop().replace(".wav", ""));
const pickBtn = (page, k) => page.locator(`#choices .pick[data-k="${k}"]`);
const bin = (page, i) => page.locator(`#choices .bin[data-i="${i}"]`);
const stars = (page) => page.locator("#stars");
const gap = (page) => page.waitForTimeout(TAP_GAP);

const ALIVE = { type: "alive", items: ["frog", "rock", "fish"] };
const POND = { type: "pond", ev: "litter", opts: ["reeds", "litter", "dog"], a: 1 };
const HOME = { type: "home", who: "beaver", opts: ["shore", "pond", "tundra"], a: 1 };
const SHARE = { type: "share", s: "geese", opts: ["swing", "muskox", "goose"], a: 2 };

test.beforeEach(async ({ page }) => { await openApp(page, "nature-keepers", { seed: 5 }); });

test("starts a 6-question round and says the first prompt", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(6);
  await expect(page.locator("h1")).toHaveText("Nature Keepers");
  await expect(page.locator("a.home")).toHaveAttribute("href", "../../micro-apps/index.html");
  await expect(page.locator("#back")).toBeDisabled();
  await expect.poll(async () => (await said(page)).length).toBeGreaterThan(0);
});

/* ---------- Is it alive? (a free activity: R7, R8) ---------- */

test("alive: the right basket takes the thing, tells its clue, and the next thing comes", async ({ page }) => {
  await setDeck(page, [ALIVE, POND]);
  await expect(page.locator("#prompt")).toHaveText("Is it living, or not living?");
  await expect(page.locator("#item")).toHaveAttribute("aria-label", "a frog");
  await bin(page, 0).click();
  await expect(bin(page, 0)).toHaveAttribute("aria-label", "Living basket, 1 thing");
  await expect.poll(() => said(page)).toEqual(["living", "why-animal", "i-rock"]);
  await expect(page.locator("#item")).toHaveAttribute("aria-label", "a rock");
});

test("alive: while a clue is told the thing stays on show, and a tap only skips the telling", async ({ page }) => {
  await setDeck(page, [ALIVE]);
  await page.evaluate(() => { HTMLMediaElement.prototype.play = () => new Promise(() => {}); }); // a clip that is still playing
  await bin(page, 0).click();
  await expect(page.locator("#item")).toHaveAttribute("aria-label", "a frog");
  await expect(page.locator("#msg")).toHaveText("Living! It grows, and it needs food and water.");
  await gap(page);
  await bin(page, 0).click();
  await expect(page.locator("#item")).toHaveAttribute("aria-label", "a rock");
  expect(await page.evaluate(() => states[0].placed)).toBe(1);
});

test("alive: the other basket wobbles and gives the clue; it never locks, and finishing counts as right", async ({ page }) => {
  await setDeck(page, [ALIVE]);
  for (let i = 0; i < 3; i++) { await bin(page, 1).click(); await gap(page); }
  await expect(page.locator("#msg")).toHaveText("Try again! It grows, and it needs food and water.");
  expect(await page.evaluate(() => [states[0].lost, states[0].placed])).toEqual([false, 0]);
  for (const i of [0, 1, 0]) { await bin(page, i).click(); await gap(page); }
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("All sorted!");
  await expect.poll(async () => (await said(page)).slice(-1)).toEqual(["sorted"]);
  await bin(page, 0).click();
  expect(await page.evaluate(() => states[0].placed)).toBe(3);
});

test("alive: a burst of taps sorts one thing, not two", async ({ page }) => {
  await setDeck(page, [{ type: "alive", items: ["frog", "fish", "bird"] }]);
  await bin(page, 0).dblclick();
  expect(await page.evaluate(() => states[0].placed)).toBe(1);
});

/* ---------- quiz questions (R1-R6) ---------- */

test("pond: shows who it matters to, names each answer as it lights up, and the right one heals the pond", async ({ page }) => {
  await setDeck(page, [POND, HOME]);
  await expect(page.locator("#prompt")).toHaveText("Litter blew into the pond!");
  await expect(page.locator("#stage .ring")).toHaveCount(2);
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["ev-litter", "ew-litter", "what-helps", "fix-reeds", "fix-litter", "fix-dog"]);
  await expect(pickBtn(page, "litter")).toHaveAttribute("aria-label", "Pick up the litter with a grown-up");
  await pickBtn(page, "litter").click();
  await expect(pickBtn(page, "litter")).toHaveClass(/done/);
  await expect(page.locator("#stage .ring")).toHaveCount(0);
  await expect(page.locator("#msg")).toContainText("The pond is clean!");
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect.poll(async () => (await said(page)).slice(-1)).toEqual(["done-litter"]);
});

test("each answer lights up while its name plays", async ({ page }) => {
  await setDeck(page, [HOME]);
  await page.evaluate(() => { window.__lit = []; const f = lightUp; lightUp = (i) => { f(i); window.__lit.push(document.querySelectorAll(".pick.say").length ? document.querySelector(".pick.say").dataset.k : ""); }; });
  await page.locator("#sayBtn").click();
  await expect.poll(() => page.evaluate(() => window.__lit)).toEqual(["", "", "shore", "pond", "tundra"]);
});

test("home: a wrong tap says Try again and dims it; right on the second tap still counts", async ({ page }) => {
  await setDeck(page, [HOME]);
  await expect(page.locator("#prompt")).toHaveText("I'm a beaver. Where do I live?");
  await pickBtn(page, "shore").click();
  await expect(pickBtn(page, "shore")).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await gap(page);
  await pickBtn(page, "pond").click();
  await expect(stars(page)).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toContainText("The pond has still water");
});

test("a double tap on a wrong answer counts once", async ({ page }) => {
  await setDeck(page, [SHARE]);
  await pickBtn(page, "swing").dblclick({ force: true });
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
});

test("two wrong taps lock it as missed, show and say the answer; ◀ shows it locked", async ({ page }) => {
  await setDeck(page, [SHARE, HOME]);
  await pickBtn(page, "swing").click();
  await gap(page);
  await pickBtn(page, "muskox").click();
  await expect(pickBtn(page, "goose")).toHaveClass(/answer/);
  await expect(pickBtn(page, "goose")).toHaveAttribute("aria-label", "Canada geese, the answer");
  await expect(page.locator("#msg")).toHaveText("Here it is! Both have Canada geese! Some fly north in spring.");
  await expect.poll(() => said(page)).toEqual(["try-again", "here-it-is", "both-geese"]);
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
  await pickBtn(page, "goose").click();
  await expect(stars(page)).toHaveText("⭐ 0");
});

test("Help me lights up the right answer; a hint comes by itself after 10 seconds, not before", async ({ page }) => {
  await setDeck(page, [ALIVE, HOME]);
  await page.locator("#hintBtn").click();
  await expect(bin(page, 0)).toHaveClass(/hint/);
  await expect.poll(() => said(page)).toEqual(["i-frog", "why-animal"]);
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await setDeck(page, [HOME]);
  await page.evaluate(() => resetHint());
  await page.clock.fastForward(5_000);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.fastForward(5_500);
  await expect(pickBtn(page, "pond")).toHaveClass(/hint/);
});

/* ---------- end of a round (R9-R14) ---------- */

test("all right: the victory shield and stars; Play again starts fresh", async ({ page }) => {
  await setDeck(page, [ALIVE, POND, SHARE]);
  for (const i of [0, 1, 0]) { await bin(page, i).click(); await gap(page); }
  await page.locator("#next").click();
  await pickBtn(page, "litter").click();
  await page.locator("#next").click();
  await pickBtn(page, "goose").click();
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Finish");
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^You got 3 of 3! Here is your shield!/);
  await expect(page.locator("#stage .win .shield")).toBeVisible();
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("ll.plays")));
  expect(Object.values(log.days)[0]["nature-keepers"]).toEqual({ rounds: 1, stars: 3 });
  await page.locator("#next").click();
  expect(await page.evaluate(() => [index, deck.length])).toEqual([0, 6]);
  await expect(stars(page)).toHaveText("⭐ 0");
});

test("▶ leaves a question unanswered: no shield, and Practise again replays just the skipped one", async ({ page }) => {
  await setDeck(page, [POND, ALIVE]);
  await pickBtn(page, "litter").click();
  await page.locator("#next").click();
  await bin(page, 0).click(); // started, not finished
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await expect(page.locator("#stage .shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(1);
  expect(await page.evaluate(() => [deck[0].type, states[0].placed])).toEqual(["alive", 0]);
  for (const i of [0, 1, 0]) { await bin(page, i).click(); await gap(page); }
  await page.locator("#next").click();
  await expect(page.locator("#stage .win .shield")).toBeVisible();
});

/* ---------- keyboard, touch, settings ---------- */

test("keyboard: digits pick, arrows move between questions and choices, Esc closes settings", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [HOME, POND]);
  await page.keyboard.press("Control+2");
  await page.keyboard.press("Alt+ArrowRight");
  expect(await page.evaluate(() => [index, states[0].solved])).toEqual([0, false]);
  await page.keyboard.press("ArrowDown");
  await expect(pickBtn(page, "shore")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(stars(page)).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("2");
  await expect(stars(page)).toHaveText("⭐ 2");
  await page.keyboard.press("ArrowLeft");
  expect(await page.evaluate(() => index)).toBe(0);
  await toggleSettings(page);
  await expect(page.locator("#setup")).toHaveClass(/open/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
});

test("swipe left goes to the next question, swipe right goes back", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await swipe(page, -150);
  expect(await page.evaluate(() => index)).toBe(1);
  await swipe(page, 150);
  expect(await page.evaluate(() => index)).toBe(0);
});

test("settings: the level, the game and the round size each start a new game", async ({ page }) => {
  const chip = (g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
  await toggleSettings(page);
  await chip("round", 8).click();
  await expect(page.locator("#progress .dot")).toHaveCount(8);
  for (const m of ["alive", "pond", "home"]) {
    await chip("mode", m).click();
    expect(await page.evaluate(() => [index, deck.every((q) => q.type === mode || (mode === "home" && q.type === "share"))])).toEqual([0, true]);
  }
  expect(await page.evaluate(() => deck.every((q) => q.opts.length === 2))).toBe(true);
  await chip("level", "medium").click();
  expect(await page.evaluate(() => deck.every((q) => q.opts.length === 3))).toBe(true);
  await expect(chip("level", "medium")).toHaveAttribute("aria-pressed", "true");
});

test("no missing audio (404) during play in either voice", async ({ page }) => {
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  for (const voice of ["girl", "boy"]) {
    await page.evaluate((v) => { document.getElementById("voice").value = v; }, voice);
    await setDeck(page, [ALIVE, POND, HOME, SHARE]);
    for (const i of [1, 0, 1, 0]) { await bin(page, i).click(); await gap(page); }
    for (const k of ["litter", "shore", "goose"]) {
      await page.locator("#next").click();
      await page.waitForTimeout(150);
      await page.locator("#hintBtn").click();
      await page.waitForTimeout(100);
      await pickBtn(page, k).click({ force: true });
      await page.waitForTimeout(150);
    }
    await page.locator("#next").click();
    await page.waitForTimeout(100);
    const played = await playedClips(page);
    expect(played.length).toBeGreaterThan(15);
    expect(played.every((p) => p.includes(voice === "boy" ? "/audio-m/" : "/audio/"))).toBe(true);
    expect(played.filter((p) => !clipExists(p))).toEqual([]);
  }
  expect(await page.evaluate(() => CLIPS_RECORDED)).toBe(true);
  expect(bad).toEqual([]);
});

test("a clip that fails to play falls back to the device voice", async ({ page }) => {
  await openApp(page, "nature-keepers", { seed: 5, failClips: true });
  await setDeck(page, [ALIVE]);
  await bin(page, 0).click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["Living!", "It grows, and it needs food and water.", "a rock"]);
});

test("every control a child can reach has a name, and answers are read out as they change", async ({ page }) => {
  for (const q of [ALIVE, POND, HOME, SHARE]) {
    await setDeck(page, [q]);
    expect(await page.evaluate(() => [...document.querySelectorAll("button, a, [role=img]")]
      .filter((e) => e.offsetParent !== null && !(e.getAttribute("aria-label") || e.textContent.trim())).map((e) => e.outerHTML.slice(0, 60)))).toEqual([]);
  }
  for (const id of ["prompt", "msg"]) await expect(page.locator(`#${id}`)).toHaveAttribute("aria-live", "polite");
});

for (const [w, h] of [[320, 568], [568, 320], [360, 740], [390, 844], [768, 1024], [1280, 720], [740, 360], [844, 390]]) {
  test(`at ${w}×${h} everything fits: no scroll, nothing cut off or under ◀ ▶, targets at least 44 px`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const problems = await page.evaluate(() => {
      const out = [], hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      level = "medium";
      const qs = [{ type: "alive", items: ["frog", "fish", "bird", "rock", "teddy", "robot"] },
        ...EVENTS.map((e) => ({ type: "pond", ev: e.k, opts: ["reeds", "litter", "dog", "dry", "trees"].filter((k) => k !== e.k).slice(0, 2).concat(e.k), a: 2 })),
        ...NATURE.filter((n) => n.ask).map((n) => ({ type: "home", who: n.k, opts: ["forest", "tundra", n.homes[0]], a: 2 })),
        ...SHARES.map((s) => ({ type: "share", s: s.k, opts: ["goose", "muskox", s.thing], a: 2 }))];
      for (const q of qs) for (const how of ["", "solved", "lost"]) {
        if (q.type === "alive" && how === "lost") continue;
        stopAudio();
        deck = Array(8).fill(q); states = deck.map(freshState); index = 0;
        if (how) states[0][how] = true;
        if (q.type === "alive") states[0].placed = how ? 6 : 5;
        renderQuestion();
        if (how === "solved") document.getElementById("msg").textContent = `${PRAISE[4]} ${document.getElementById("msg").textContent}`; // as celebrate() writes it
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const bar = document.querySelector("header").getBoundingClientRect();
        const parts = [...document.querySelectorAll("#progress, #prompt, #stage > *, #msg, #choices > button, .buttons .btn")];
        if (document.documentElement.scrollWidth > innerWidth) out.push("sideways scroll");
        parts.forEach((e, i) => {
          const r = e.getBoundingClientRect(), tag = `${q.type} ${q.ev || q.who || q.s || ""} ${how} ${e.id || e.className}`;
          if (arrows.some((a) => hit(a, r)) || hit(bar, r) || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.left < -1) out.push(tag);
          if (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44)) out.push(`${tag} small`);
          if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push(`${tag} spills`);
          for (const o of parts.slice(i + 1)) if (hit(r, o.getBoundingClientRect())) out.push(`${tag} over ${o.id || o.className}`);
        });
      }
      return [...new Set(out)];
    });
    expect(problems).toEqual([]);
  });
}
