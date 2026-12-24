// Browser play-through tests for Feeling Friends (golden rules R1–R15, C, A, V).
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, swipe, toggleSettings, skipIntro } = require("../helpers");

/** Replace the round with fixed questions, each [type, story key, choices...]. */
async function setDeck(page, qs) {
  await page.evaluate((qs) => {
    stopAudio();
    deck = qs.map(([type, k, ...items]) => {
      const s = (type === "feel" ? SCENES : MOMENTS).find((x) => x.k === k);
      return { type, k, items, ok: items.map((x, i) => (type === "feel" ? x === s.f : s.ok.includes(x)) ? i : -1).filter((i) => i >= 0) };
    });
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
  }, qs);
}
const TOWER = ["feel", "tower", "happy", "sad", "proud"], SWING = ["help", "swing", "grab", "turn", "swap"];

/** What the game said, as clip names (or device-voice text while clips aren't recorded). */
const said = (page) => page.evaluate(() => [
  ...window.__clips.map((p) => clipText(decodeURIComponent(p).split("/").pop().replace(/\.wav$/, ""))), ...window.__spoken]);
const text = (page, ...names) => page.evaluate((ns) => ns.map((n) => clipText(n)), names);
const clearSaid = (page) => page.evaluate(() => { window.__spoken.length = 0; window.__clips.length = 0; });
const choice = (page, i) => page.locator(`#stage .choice[data-value="${i}"]`);
const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
const at = (page) => page.evaluate(() => index);

test.beforeEach(async ({ page }) => { await openApp(page, "feeling-friends", { seed: 5 }); });

test("starts a 6-question round, both games in turn, and says the story and every choice", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(6);
  expect(await page.evaluate(() => deck.map((q) => q.type))).toEqual(["feel", "help", "feel", "help", "feel", "help"]);
  await expect(page.locator("#back")).toBeDisabled();
  await expect(page.locator("#stage .choice")).toHaveCount(3);
  const want = await page.evaluate(() => promptClips(deck[0], states[0]).map(clipText));
  expect(want).toHaveLength(4);
  await expect.poll(() => said(page)).toEqual(want);
});

test("a choice lights up while its name is said (no reading needed)", async ({ page }) => {
  await setDeck(page, [TOWER]);
  await page.evaluate(() => showSaying("f-sad"));
  await expect(choice(page, 1)).toHaveClass(/saying/);
  await expect(page.locator(".saying")).toHaveCount(1);
  await page.evaluate(() => stopAudio());
  await expect(page.locator(".saying")).toHaveCount(0);
});

test("How do they feel? The right face on the first tap: praise, and the game says maybe", async ({ page }) => {
  await setDeck(page, [TOWER, SWING]);
  await expect(page.locator("#prompt")).toHaveText("Beaver's tall tower fell down. How might Beaver feel?");
  await expect(page.locator("#scene .friend")).toHaveAttribute("data-look", "sad"); // Little: the face shows it
  await expect(choice(page, 0)).toHaveAttribute("aria-label", "happy");
  await choice(page, 1).click();
  await expect(choice(page, 1)).toHaveClass(/done/);
  await expect(choice(page, 1)).toHaveAttribute("aria-label", "sad, the answer");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText(/^Maybe sad\./);
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(await text(page, "a-sad"));
});

test("Medium: four faces, and the friend's face waits until the child has thought about it", async ({ page }) => {
  await toggleSettings(page);
  await chip(page, "level", "medium").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#stage .choice")).toHaveCount(4);
  await setDeck(page, [["feel", "ball", "happy", "calm", "leftout", "proud"]]);
  await expect(page.locator('#scene [data-friend="beaver"]')).toHaveAttribute("data-look", "plain");
  await choice(page, 2).click();
  await expect(page.locator('#scene [data-friend="beaver"]')).toHaveAttribute("data-look", "leftout");
});

test("two friends, one slide: different feelings are okay", async ({ page }) => {
  await setDeck(page, [["feel", "slide", "scared", "happy", "mad"]]);
  await choice(page, 0).click();
  await expect(page.locator("#prompt")).toContainText("Friends can feel different things. That's okay.");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(await text(page, "a-scared", "both-ok"));
});

for (const [i, mine, other] of [[1, "turn", "swap"], [2, "swap", "turn"]]) {
  test(`What could help? Both kind ways count as right (${mine})`, async ({ page }) => {
    await setDeck(page, [SWING]);
    await choice(page, i).click();
    await expect(page.locator("#stars")).toHaveText("⭐ 1");
    await expect(choice(page, i)).toHaveClass(/done/);
    await expect(page.locator("#choices .answer")).toHaveCount(1);
    await expect.poll(async () => (await said(page)).slice(1)).toEqual(await text(page, `act-${mine}`, "also", `act-${other}`));
  });
}

test("first miss: wobble, dim, Try again; right on the second tap still counts (R2, R4)", async ({ page }) => {
  await setDeck(page, [TOWER]);
  await choice(page, 0).click();
  await expect(choice(page, 0)).toHaveClass(/wobble/);
  await expect(choice(page, 0)).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await expect.poll(() => said(page)).toEqual(await text(page, "try-again", "s-tower"));
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 1).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("second miss locks the question and shows the answer; ◀ comes back to it locked (R3, R5)", async ({ page }) => {
  await setDeck(page, [TOWER, SWING]);
  await choice(page, 0).click();
  await page.waitForTimeout(TAP_GAP);
  await clearSaid(page);
  await choice(page, 2).click();
  await expect(choice(page, 1)).toHaveClass(/answer/);
  await expect(page.locator("#msg")).toHaveText("Here it is!");
  await expect.poll(() => said(page)).toEqual(await text(page, "here-it-is", "a-sad"));
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 1).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(choice(page, 1)).toHaveClass(/answer/);
  await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
  await expect(page.locator("body")).not.toContainText(/wrong/i);
});

test("a double tap or mashing counts once (R1)", async ({ page }) => {
  await setDeck(page, [TOWER, SWING]);
  await choice(page, 0).dblclick();
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await page.waitForTimeout(TAP_GAP);
  for (let i = 0; i < 4; i++) await choice(page, 1).click({ force: true });
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  expect(await at(page)).toBe(0);
});

test("all right: the shield, the safety message seen and said, one line in the play log, Play again", async ({ page }) => {
  for (let i = 0; i < 6; i++) {
    await choice(page, await page.evaluate(() => deck[index].ok[0])).click();
    await expect(page.locator("#stars")).toHaveText(`⭐ ${i + 1}`);
    await page.locator("#next").click();
  }
  await expect(page.locator("#finish .win .shield")).toBeVisible();
  await expect(page.locator("#finish .safe")).toHaveText((await text(page, "safe"))[0]);
  await expect.poll(async () => (await said(page)).slice(-2)).toEqual(await text(page, "all-right", "safe"));
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("ll.plays")));
  expect(Object.values(log.days)[0]["feeling-friends"]).toEqual({ rounds: 1, stars: 6 });
  await page.locator("#next").click();
  expect(await at(page)).toBe(0);
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  // the next finish still shows the message, without saying it again
  await page.evaluate(() => { states.forEach((s) => { s.solved = true; }); index = deck.length - 1; renderQuestion(); goNext(); });
  await expect(page.locator("#finish .safe")).toBeVisible();
  await expect.poll(async () => (await said(page)).slice(-1)).toEqual(await text(page, "all-right"));
  await page.waitForTimeout(300);
  expect((await said(page)).slice(-1)).toEqual(await text(page, "all-right"));
});

test("▶ leaves a question unanswered: no shield, no log (R6)", async ({ page }) => {
  await setDeck(page, [TOWER]);
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
  await expect(page.locator(".shield")).toHaveCount(0);
  expect(await page.evaluate(() => [states[0].solved, states[0].lost, localStorage.getItem("ll.plays")])).toEqual([false, false, null]);
});

test("Practise again replays just the missed one, and can earn the shield (R10, R14)", async ({ page }) => {
  await setDeck(page, [TOWER, SWING]);
  await choice(page, 0).click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 2).click();
  await page.locator("#next").click();
  await choice(page, 1).click();
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await expect(page.locator(".shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(1);
  await choice(page, 1).click();
  await page.locator("#next").click();
  await expect(page.locator("#finish .win .shield")).toBeVisible();
});

test("Help me makes a right one glow; by itself only after a good pause", async ({ page }) => {
  await setDeck(page, [TOWER]);
  await page.locator("#hintBtn").click();
  await expect(choice(page, 1)).toHaveClass(/hint/);
  await expect(page.locator(".hint")).toHaveCount(1);
  await page.clock.install();
  await page.reload();
  await skipIntro(page);
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await page.clock.fastForward(12_000);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.fastForward(7_000);
  await expect(page.locator(".hint")).toHaveCount(1);
});

/* ---------- calm corner ---------- */

test("calm corner: opens from any question, breathes 4 s in and 4 s out three times, and goes back to the same question", async ({ page }) => {
  await page.clock.install();
  await page.locator("#next").click();
  const before = await page.evaluate(() => JSON.stringify([deck, states, index]));
  await page.locator("#calmBtn").click();
  await expect(page.locator("main")).toBeHidden();
  await expect(page.locator("#next")).toBeHidden();
  await expect(page.locator("[data-calm]")).toHaveCount(3);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000)); // from here only runFor moves time
  await page.locator('[data-calm="breathe"]').click();
  const size = () => page.evaluate(() => Number(document.querySelector(".tummy").style.getPropertyValue("--size")));
  const words = page.locator("#cornerText");
  let last = 0;
  for (let breath = 0; breath < 3; breath++) {
    await expect(words).toHaveText((await text(page, "in"))[0]);
    last = await size();
    for (let s = 0; s < 3; s++) { await page.clock.runFor(1000); const n = await size(); expect(n).toBeGreaterThan(last); expect(n - last).toBeLessThan(0.2); last = n; }
    await page.clock.runFor(1000);
    await expect(words).toHaveText((await text(page, "out"))[0]);
    for (let s = 0; s < 3; s++) { const n = await size(); expect(n).toBeLessThan(last); last = n; await page.clock.runFor(1000); }
    await page.clock.runFor(1000);
  }
  await expect(words).toHaveText((await text(page, "calm-end"))[0]);
  await page.locator("#cornerBack").click();
  await expect(page.locator("main")).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify([deck, states, index]))).toBe(before);
});

test("calm corner: Stop works at once, and leaving stops everything", async ({ page }) => {
  await page.clock.install();
  await page.locator("#calmBtn").click();
  await page.locator('[data-calm="squeeze"]').click();
  await expect(page.locator("#cornerText")).toHaveText((await text(page, "hands"))[0]);
  await page.locator("#cornerStop").click();
  await expect(page.locator("[data-calm]")).toHaveCount(3);
  await page.locator('[data-calm="count"]').click();
  await page.clock.runFor(4000);
  await expect(page.locator(".flower.on")).toHaveCount(3);
  await page.locator("#cornerBack").click();
  await clearSaid(page);
  await page.clock.runFor(10_000);
  expect(await said(page)).not.toEqual(expect.arrayContaining(await text(page, "n-4")));
  await expect(page.locator("#corner")).toBeHidden();
});

/* ---------- How are you today? ---------- */

test("How are you today?: every face is answered kindly, nothing is stored or scored", async ({ page }) => {
  const before = await page.evaluate(() => JSON.stringify([deck, states, index, { ...localStorage }]));
  for (const k of await page.evaluate(() => levelFeelings().map((f) => f.k))) {
    await page.locator("#todayBtn").click();
    await page.locator(`[data-today="${k}"]`).click();
    await expect(page.locator("#cornerText")).toContainText((await text(page, `t-${k}`))[0]);
    await expect(page.locator("#cornerStage .friend")).toHaveAttribute("data-look", k);
    await page.locator("#cornerBack").click();
  }
  expect(await page.evaluate(() => JSON.stringify([deck, states, index, { ...localStorage }]))).toBe(before);
  expect(await page.evaluate(() => sessionStorage.length + document.cookie.length)).toBe(0);
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
});

test("scared gets the safety message too; there is nowhere to type", async ({ page }) => {
  await page.locator("#todayBtn").click();
  await page.locator('[data-today="scared"]').click();
  await expect(page.locator("#cornerText")).toContainText((await text(page, "safe"))[0]);
  await expect(page.locator("input, textarea, [contenteditable]")).toHaveCount(0);
});

/* ---------- controls ---------- */

test("keys: arrows, 1–4, and Esc leaves a corner", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [TOWER, SWING]);
  await page.keyboard.press("1");
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("2");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  expect(await at(page)).toBe(1);
  await page.keyboard.press("Alt+ArrowLeft");
  expect(await at(page)).toBe(1);
  await page.locator("#calmBtn").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('[data-calm="breathe"]')).toBeFocused();
  await page.keyboard.press("2"); // no question to answer in here
  await page.keyboard.press("Escape");
  await expect(page.locator("#corner")).toBeHidden();
  await expect(page.locator("#calmBtn")).toBeFocused();
  expect(await page.evaluate(() => [index, states[1].solved])).toEqual([1, false]);
  await page.keyboard.press("ArrowDown");
  await expect(choice(page, 0)).toBeFocused();
});

test("swipe turns the question, but not inside a corner", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await swipe(page, -150);
  expect(await at(page)).toBe(1);
  await swipe(page, 150);
  expect(await at(page)).toBe(0);
  await page.locator("#calmBtn").click();
  await swipe(page, -150);
  expect(await at(page)).toBe(0);
});

test("settings: game, level and round size each start a new game", async ({ page }) => {
  await page.locator("#settingsBtn").click();
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
  await page.locator("#calmBtn").click();
  await toggleSettings(page);
  await chip(page, "round", 4).click();
  await expect(page.locator("#corner")).toBeHidden(); // a new game leaves the corner
  await expect(page.locator("#progress .dot")).toHaveCount(4);
  for (const m of ["feel", "help"]) {
    await chip(page, "mode", m).click();
    expect(await page.evaluate(() => deck.map((q) => q.type))).toEqual([m, m, m, m]);
  }
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
});

test("no missing audio (404) in either voice, corners included", async ({ page }) => {
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  for (const v of ["girl", "boy"]) {
    await page.evaluate((v) => { document.getElementById("voice").value = v; }, v);
    await setDeck(page, [SWING]);
    await page.locator("#sayBtn").click();
    await page.waitForTimeout(100);
    await choice(page, 1).click();
    await page.waitForTimeout(100);
    await page.locator("#calmBtn").click();
    await page.waitForTimeout(100);
    await page.locator("#cornerBack").click();
    const played = await playedClips(page);
    if (await page.evaluate(() => CLIPS_RECORDED)) {
      expect(played.length).toBeGreaterThan(8);
      expect(played.every((p) => p.includes(v === "boy" ? "/audio-m/" : "/audio/"))).toBe(true);
      expect(played.filter((p) => !clipExists(p))).toEqual([]);
    }
  }
  expect(bad).toEqual([]);
});

test("a clip that fails to play falls back to the device voice", async ({ page }) => {
  await openApp(page, "feeling-friends", { seed: 5, failClips: true });
  await setDeck(page, [TOWER]);
  await page.locator("#sayBtn").click();
  await expect.poll(() => page.evaluate(() => window.__spoken[0])).toBe("Beaver's tall tower fell down. How might Beaver feel?");
});

test("the home button goes back to the playroom", async ({ page }) => {
  await expect(page.locator("a.home")).toHaveAttribute("href", "../../micro-apps/index.html");
  await expect(page.locator("a[href^='http']")).toHaveCount(0);
});

for (const [w, h] of [[320, 568], [390, 844], [568, 320], [844, 390], [768, 1024], [1280, 800]]) {
  test(`at ${w}×${h} every story, corner and finish fits; nothing overlaps; targets are 44 px`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    test.slow();
    await page.setViewportSize({ width: w, height: h });
    const problems = await page.evaluate(() => {
      const out = new Set();
      const check = (name) => {
        const shown = (e) => e.getClientRects().length > 0;
        const els = [...document.querySelectorAll("header a, header button, .place, #prompt, #scene, #stage .choice, #stage .safe, #stage .shield, #practise, #msg, .arrow, main .btn, #cornerText, #cornerStage .choice, .big, .corner-buttons .btn")].filter(shown);
        const boxes = els.map((e) => [e.id || e.className.baseVal || e.className, e.getBoundingClientRect(), e.tagName]);
        boxes.forEach(([n, r, tag], i) => {
          if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.add(`${name}: ${n} off screen`);
          if (tag === "BUTTON" && (r.width < 44 || r.height < 44)) out.add(`${name}: ${n} is ${Math.round(r.width)}×${Math.round(r.height)}`);
          boxes.slice(i + 1).forEach(([m, q]) => {
            if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) out.add(`${name}: ${n} over ${m}`);
          });
        });
        document.querySelectorAll(".cap").forEach((e) => { if (shown(e) && e.scrollWidth > e.clientWidth + 1) out.add(`${name}: "${e.textContent}" cut off`); });
        if (document.documentElement.scrollWidth > innerWidth) out.add(`${name}: sideways scroll`);
      };
      stopAudio();
      for (const lv of ["easy", "medium", "hard"]) {
        level = lv;
        deck = [...SCENES.filter(inLevel).map(makeFeel), ...MOMENTS.filter(inLevel).map(makeHelp), ...(lv === "hard" ? PAIRS.map(makeTwo) : [])];
        const all = deck;
        for (const q of all) {
          deck = [q, all[0], all[1], all[2], all[3], all[4], all[5], all[6]];
          states = deck.map(freshState); index = 0;
          renderQuestion(); check(`${lv} ${q.k}`);
          if (q.type === "two") { states[0].tries = 1; states[0].got = [q.ok[0]]; renderQuestion(); check(`${lv} ${q.k} half`); states[0].got = q.ok; }
          states[0].chosen = q.ok[0]; states[0].solved = true;
          renderQuestion(); check(`${lv} ${q.k} answered`);
        }
        openCorner("calm"); check(`${lv} calm`);
        for (const c of CALM) { runCalm(c.k); check(`${lv} ${c.k}`); }
        calmStep(CALM[0], 99, 0); check(`${lv} calm end`);
        openCorner("today"); check(`${lv} today`);
        for (const f of levelFeelings()) { pickToday(f.k); check(`${lv} today ${f.k}`); }
        closeCorner();
        index = deck.length;
        renderQuestion(); check(`${lv} finish, practise`);
        states.forEach((s) => { s.solved = true; });
        renderQuestion(); check(`${lv} finish, shield`);
      }
      return [...out];
    });
    expect(problems).toEqual([]);
  });
}
