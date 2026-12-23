// Shape Friends: Matching halves (Ontario Kindergarten 2026, A9.4). A quiz question: golden rules R1-R6.
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, clipExists, playedClips, toggleSettings } = require("../helpers");

/** Replace the round with fixed pictures; the three halves are always match, same, other from the left. */
async function setDeck(page, pics, lv = "easy") {
  await page.evaluate(([pics, lv]) => {
    mode = "halves"; level = lv;
    showOptions();
    stopAudio();
    deck = pics.map((k) => ({ ...makeHalves(k), choices: ["match", "same", "other"] }));
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__clips.length = 0;
  }, [pics, lv]);
}
const clips = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));
const half = (page, v) => page.locator(`#choices .choice[data-value="${v}"]`);

test.beforeEach(async ({ page }) => { await openApp(page, "shape-friends", { seed: 4 }); });

test("the table: known pictures, drawn safely, sideways folds never on Easy", async ({ page }) => {
  const H = await page.evaluate(() => HALVES);
  expect(new Set(H.map((h) => h.k)).size).toBe(H.length);
  expect(H.filter((h) => !h.big).length).toBeGreaterThanOrEqual(5);
  expect(H.filter((h) => h.across).length).toBeGreaterThanOrEqual(2); // another sideways picture to choose from
  for (const h of H) {
    expect(h.k).toMatch(/^[a-z]+$/);
    expect(h.name).toMatch(/^[a-z ]+$/);
    expect(h.bg, h.k).toMatch(/^#[0-9a-f]{6}$/);
    expect(h.art, h.k).not.toMatch(/<text|<image|id=|url\(/);
    if (h.across) expect(h.big, `${h.k} folds sideways`).toBe(true);
  }
});

test("rounds: every picture once, Easy never folds sideways, Medium always does at least once", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    mode = "halves";
    for (const lv of ["easy", "medium"]) for (const n of [3, 5, 10]) for (let r = 0; r < 60; r++) {
      level = lv; roundSize = n;
      const d = makeDeck(), pool = HALVES.filter((h) => lv === "medium" || !h.big);
      if (d.length !== Math.min(n, pool.length)) out.push(`${lv}/${n}: ${d.length}`);
      if (new Set(d.map((q) => q.pic)).size !== d.length) out.push(`${lv}/${n}: a picture twice`);
      const sideways = d.filter((q) => halfOf(q.pic).across).length;
      if (lv === "easy" ? sideways : !sideways) out.push(`${lv}/${n}: ${sideways} sideways`);
      for (const q of d) {
        if ([...q.choices].sort().join() !== "match,other,same") out.push("choices");
        if (q.other === q.pic || !!halfOf(q.other).across !== !!halfOf(q.pic).across) out.push(`${q.pic}: other ${q.other}`);
      }
    }
    return [...new Set(out)];
  });
  expect(problems).toEqual([]);
});

test("the half that matches is a true mirror: the finished picture is the same flipped over its fold", async ({ page }) => {
  const off = await page.evaluate(async () => {
    const draw = async (k) => {
      const inner = halfSVG(k, false) + farHalf({ pic: k }, "match");
      const img = new Image();
      img.src = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">${inner}</svg>`);
      await img.decode();
      const c = document.createElement("canvas"); c.width = c.height = 200;
      const x = c.getContext("2d"); x.drawImage(img, 0, 0);
      return x.getImageData(0, 0, 200, 200).data;
    };
    const out = [];
    for (const h of HALVES) {
      const d = await draw(h.k);
      let bad = 0, flat = 0;
      for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
        const i = 4 * (y * 200 + x), j = 4 * (h.across ? (199 - y) * 200 + x : y * 200 + 199 - x);
        if (Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]) > 60) bad++;
        // the half that is not flipped must look clearly different on that side
        const s = 4 * (h.across ? ((y + 100) % 200) * 200 + x : y * 200 + (x + 100) % 200);
        if (Math.abs(d[i] - d[s]) + Math.abs(d[i + 1] - d[s + 1]) + Math.abs(d[i + 2] - d[s + 2]) > 60) flat++;
      }
      if (bad > 200) out.push(`${h.k}: ${bad} pixels don't mirror`);
      if (flat < 4000) out.push(`${h.k}: not flipped looks almost the same (${flat})`);
    }
    return out;
  });
  expect(off).toEqual([]);
});

test("the matching half scores, fills the card, and the card folds shut as the voice says so", async ({ page }) => {
  await setDeck(page, ["butterfly", "house"]);
  await expect(page.locator("#prompt")).toHaveText("Find the other half of the butterfly!");
  await expect(page.locator("#board svg").first()).toHaveAttribute("aria-label", "Half of a butterfly");
  await expect(page.locator("#choices .choice")).toHaveCount(3);
  await page.locator("#sayBtn").click();
  await expect.poll(() => clips(page)).toEqual(["half-butterfly"]);
  await half(page, "match").click();
  await expect(half(page, "match")).toHaveClass(/done/);
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("Two matching halves make a butterfly!");
  await expect(page.locator("#msg")).toHaveText(/Fold it shut\. Both sides match!$/);
  await expect.poll(async () => (await clips(page)).slice(2)).toEqual(["match-butterfly", "fold-shut"]);
  await expect(page.locator("#board .flap")).toHaveClass(/folding/);
  await page.waitForTimeout(TAP_GAP);
  await half(page, "same").click();
  expect(await page.evaluate(() => [states[0].solved, states[0].tries])).toEqual([true, 0]);
});

test("not flipped: it is shown on the card for a moment, with a kind clue; right on the retry counts", async ({ page }) => {
  await setDeck(page, ["face"]);
  await half(page, "same").dblclick(); // a double tap counts once
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await expect(half(page, "same")).toHaveClass(/tried/);
  await expect(page.locator("#msg")).toHaveText("Try again! Look for the one that faces the other way!");
  await expect.poll(() => clips(page)).toEqual(["try-again", "other-way"]);
  await expect(page.locator("#board .flap text")).toHaveCount(0);
  await expect(page.locator("#board .flap text")).toHaveCount(1, { timeout: 3000 });
  await half(page, "match").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("two misses lock it and show the match; ◀ keeps it locked; Practise again replays it", async ({ page }) => {
  await setDeck(page, ["ladybug", "leaf"], "medium");
  await expect(page.locator("#board .flap")).toHaveClass(/across/);
  await half(page, "other").click();
  await page.waitForTimeout(TAP_GAP);
  await half(page, "same").click();
  await expect(half(page, "match")).toHaveClass(/answer/);
  await expect(half(page, "match")).toHaveAttribute("aria-label", "ladybug half, the answer");
  await expect(page.locator("#msg")).toHaveText("Here it is! Fold it shut. Both sides match!");
  await expect.poll(async () => (await clips(page)).slice(-3)).toEqual(["here-it-is", "match-ladybug", "fold-shut"]);
  // the late "take it off again" timer of the first miss never empties the finished card
  await page.waitForTimeout(1500);
  await expect(page.locator("#board .flap text")).toHaveCount(0);
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(half(page, "match")).toHaveClass(/answer/);
  await half(page, "match").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await page.locator("#next").click();
  await half(page, "match").click();
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(1);
  await half(page, "match").click();
  await page.locator("#next").click();
  await expect(page.locator("#stage .win .shield")).toBeVisible();
});

test("▶ leaves it unanswered; Help me glows the match; Up/Down and Enter answer", async ({ page, isMobile }) => {
  await setDeck(page, ["snowflake", "leaf"]);
  await page.locator("#hintBtn").click();
  await expect(half(page, "match")).toHaveClass(/hint/);
  await expect(page.locator("#choices .hint")).toHaveCount(1);
  await page.locator("#next").click();
  expect(await page.evaluate(() => isLocked(states[0]))).toBe(false);
  if (isMobile) return;
  await page.keyboard.press("ArrowDown");
  await expect(half(page, "match")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("settings: Halves is a game of its own, with a level and a round size", async ({ page }) => {
  await toggleSettings(page);
  await page.locator('.chip[data-group="mode"][data-val="halves"]').click();
  await page.locator('.chip[data-group="round"][data-val="3"]').click();
  expect(await page.evaluate(() => deck.map((q) => q.type))).toEqual(["halves", "halves", "halves"]);
  await expect(page.locator('.chip[data-group="count"]').first()).toBeHidden();
  // every mode still draws its own parts after Halves
  await page.locator('.chip[data-group="mode"][data-val="build"]').click();
  await expect(page.locator("#tray .piece")).toHaveCount(1);
  await expect(page.locator("#choices .choice")).toHaveCount(0);
  await page.locator('.chip[data-group="mode"][data-val="find"]').click();
  await expect(page.locator("#stage")).toBeVisible();
});

test("no missing audio in either voice", async ({ page }) => {
  for (const v of ["girl", "boy"]) {
    await page.locator("#voice").evaluate((s, v) => { s.value = v; }, v);
    await setDeck(page, ["plane"], "medium");
    await page.locator("#sayBtn").click();
    await half(page, "same").click();
    await page.waitForTimeout(TAP_GAP);
    await half(page, "match").click();
    await page.waitForTimeout(200);
    const played = await playedClips(page);
    expect(played.length).toBeGreaterThan(4);
    expect(played.filter((p) => !clipExists(p))).toEqual([]);
  }
});

for (const [w, h] of [[320, 568], [360, 740], [390, 844], [844, 390], [568, 320], [1280, 800]]) {
  test(`at ${w}×${h} the card and all three halves fit, clear of the arrows, 44 px or more`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const out = [];
    for (const pic of ["snowflake", "ladybug"]) for (const how of ["open", "solved", "lost"]) {
      await setDeck(page, [pic], "medium");
      out.push(...(await page.evaluate(([how, pic]) => {
        if (how !== "open") { states[0][how] = true; renderQuestion(); }
        if (how === "open") document.getElementById("msg").textContent = "Try again! " + PHRASES["other-way"];
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const bad = [...document.querySelectorAll("#board, #choices .choice, .buttons .btn, #prompt, #msg")].map((e) => [e, e.getBoundingClientRect()])
          .filter(([, r]) => arrows.some((a) => hit(a, r)) || r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || r.width < 44 || (r.height < 44 && r.width < 200))
          .map(([e, r]) => `${pic} ${how}: ${e.id || e.className} ${Math.round(r.top)}-${Math.round(r.bottom)}`);
        if (document.documentElement.scrollWidth > innerWidth) bad.push("sideways scroll");
        const card = document.getElementById("board").getBoundingClientRect();
        if (card.width < 120) bad.push(`${pic}: card only ${card.width}px`);
        return bad;
      }, [how, pic])));
    }
    expect(out).toEqual([]);
  });
}
