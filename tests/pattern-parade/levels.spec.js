// Pattern Parade: Easy | Medium | Hard, and Hard's new games: the same pattern with new things, find the mix-up,
// growing patterns. Golden rules R1-R7, C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp, clipExists, toggleSettings, skipIntro } = require("../helpers");
const TAP_GAP = 400;

const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
const bead = (page, i) => page.locator(`#strip .bead[data-i="${i}"]`);
const tower = (page, i) => page.locator(`#strip .tower[data-i="${i}"]`);
const choice = (page, k) => page.locator(`#choices .choice[data-k="${k}"]`);
const said = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));
const clear = (page) => page.evaluate(() => { window.__clips.length = 0; });

async function ask(page, ...qs) {
  await page.evaluate((qs) => {
    stopAudio();
    deck = qs.map(buildQuestion); states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0;
  }, qs);
}
const COPY = { type: "copy", core: "AAB", skin: "shape", keys: ["circle", "star"], others: ["red", "blue", "yellow"] };
const OOPS = { type: "oops", core: "AAB", skin: "colour", keys: ["red", "blue"], at: 4, into: "blue" };
const GROW = { type: "grow", row: [1, 2, 3, 4], gap: 3, colour: "blue" };

test("levels: Easy until a grown-up chooses, then remembered for this game", async ({ page }) => {
  await openApp(page, "pattern-parade", { seed: 5 });
  expect(await page.evaluate(() => level)).toBe("easy");
  await toggleSettings(page);
  await expect(chip(page, "level", "easy")).toHaveAttribute("aria-pressed", "true");
  for (const v of ["copy", "oops", "grow"]) await expect(chip(page, "mode", v)).toBeHidden();
  await chip(page, "level", "hard").click();
  await expect(page.locator("#levelNote")).toContainText("patterns that grow");
  for (const v of ["copy", "oops", "grow"]) {
    await chip(page, "mode", v).click();
    expect(await page.evaluate(() => [...new Set(deck.map((q) => q.type))])).toEqual([v]);
  }
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("hard");
  await toggleSettings(page);
  await chip(page, "mode", "grow").click();
  await chip(page, "level", "medium").click(); // Hard's own game goes away with Hard
  expect(await page.evaluate(() => mode)).toBe("mix");
  await expect(chip(page, "mode", "mix")).toHaveAttribute("aria-pressed", "true");
});

test("every level makes sound questions, and the patterns get harder through a round", async ({ page }) => {
  await openApp(page, "pattern-parade", { seed: 5 });
  const problems = await page.evaluate(() => {
    const out = [];
    for (const l of ["easy", "medium", "hard"]) {
      level = l; mode = "mix";
      for (let n = 0; n < 60; n++) {
        const d = makeDeck(8);
        const rank = d.filter((q) => q.core).map((q) => CORES.indexOf(q.core));
        if (rank.join() !== [...rank].sort().join()) out.push(`${l}: order ${rank}`);
        if ([...new Set(d.slice(0, 4).map((q) => q.type))].sort().join() !== [...LEVELS[l].mix].sort().join()) out.push(`${l}: kinds`);
        for (const q of d) {
          if (q.type === "oops") {
            const off = q.shown.map((it, i) => (it !== q.seq[i] ? i : -1)).filter((i) => i >= 0);
            if (off.join() !== String(q.at) || q.at < q.core.length) out.push(`oops ${q.core}: ${off}`);
          }
          if (q.type === "copy") {
            if (q.choices.length !== CHOICES || q.choices.some((c) => skinOf(c) === q.skin || skinOf(c) === "sound")) out.push("copy choices");
            if (clashes(q.choices.map((c) => c.k))) out.push("copy: clashing colours");
          }
          if (q.type === "grow") {
            if (q.row.some((x, i) => i && x - q.row[i - 1] !== q.by) || Math.abs(q.by) !== 1) out.push(`grow ${q.row}`);
            if (q.answer.n !== q.row[q.gap] || q.gap < 1 || new Set(q.choices.map((c) => c.n)).size !== 3) out.push(`grow choices ${q.row}`);
            if (q.choices.some((c) => c.n < 1 || c.n > 6)) out.push("grow: too tall");
          }
        }
      }
    }
    return [...new Set(out)].slice(0, 10);
  });
  expect(problems).toEqual([]);
});

test("same pattern, new things: the child chooses the things; a tap that breaks the pattern says why", async ({ page }) => {
  await openApp(page, "pattern-parade", { seed: 5 });
  await ask(page, COPY);
  await expect(page.locator("#prompt")).toHaveText("Make the same pattern with new things!");
  await expect(page.locator("#make .bead.slot")).toHaveCount(6);
  await choice(page, "yellow").click();
  await clear(page);
  await choice(page, "red").click(); // the second circle needs yellow again
  await expect(choice(page, "red")).toHaveClass(/wobble/);
  await expect.poll(() => said(page)).toEqual(["try-again", "item-circle", "item-yellow", "item-circle"]);
  await choice(page, "yellow").click();
  await clear(page);
  await choice(page, "yellow").click(); // the star is new: it needs something new
  await expect(page.locator("#msg")).toContainText("Pick a different one here!");
  await expect.poll(() => said(page)).toEqual(["try-again", "item-star", "new-one"]);
  await clear(page);
  for (const k of ["blue", "yellow", "yellow", "blue"]) await choice(page, k).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#make")).toHaveAttribute("aria-label", "Your pattern: yellow, yellow, blue, yellow, yellow, blue");
  await expect.poll(async () => (await said(page)).slice(-7)).toEqual(["item-yellow", "item-yellow", "item-blue", "item-yellow", "item-yellow", "item-blue", "same-pattern"]);
});

test("same pattern, new things: Help me points at a thing that keeps the pattern", async ({ page }) => {
  await openApp(page, "pattern-parade", { seed: 5 });
  await ask(page, COPY);
  for (let i = 0; i < 6; i++) {
    await page.locator("#hintBtn").click();
    await expect(page.locator("#choices .hint")).toHaveCount(1);
    await page.locator("#choices .hint").click({ force: true });
  }
  expect(await page.evaluate(() => [states[0].solved, states[0].tries])).toEqual([true, 0]);
});

test("find the mix-up: a miss says the part that repeats; found on the retry counts", async ({ page }) => {
  await openApp(page, "pattern-parade", { seed: 5 });
  await ask(page, OOPS);
  await expect(page.locator("#prompt")).toHaveText("One is mixed up! Which one?");
  await expect(page.locator("#strip .frame")).toHaveCount(1);
  await bead(page, 0).click();
  await expect(bead(page, 0)).toHaveClass(/tried/);
  await expect.poll(() => said(page)).toEqual(["try-again", "this-part", "item-red", "item-red", "item-blue", "item-red", "item-red", "item-blue", "item-red", "item-blue", "item-blue"]);
  await bead(page, 0).click({ force: true });
  expect(await page.evaluate(() => states[0].tries)).toBe(1);
  await page.waitForTimeout(TAP_GAP);
  await bead(page, 4).click();
  await expect(bead(page, 4)).toHaveAttribute("aria-label", "red");
  await expect(bead(page, 4)).toHaveClass(/filled/);
  await expect(page.locator("#msg")).toContainText("Red goes here!");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("find the mix-up: two misses lock it and show the right one", async ({ page }) => {
  await openApp(page, "pattern-parade", { seed: 5 });
  await ask(page, OOPS, GROW);
  await bead(page, 1).dblclick();
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await bead(page, 5).click();
  await expect(bead(page, 4)).toHaveClass(/revealed/);
  await expect(page.locator("#msg")).toHaveText("Here it is! Red goes here!");
  await expect.poll(async () => (await said(page)).slice(0, 2)).toEqual(["here-it-is", "item-red"]);
  await page.locator("#next").click();
  await page.locator("#back").click();
  await bead(page, 4).click();
  expect(await page.evaluate(() => [states[0].lost, states[0].solved])).toEqual([true, false]);
});

test("growing: a miss says how it changes; two misses lock and show the tower", async ({ page }) => {
  await openApp(page, "pattern-parade", { seed: 5 });
  await ask(page, GROW, { type: "grow", row: [5, 4, 3, 2], gap: 2, colour: "yellow" });
  await expect(page.locator("#prompt")).toHaveText("What comes next?");
  await expect(tower(page, 3)).toHaveText("?");
  await choice(page, "3").click();
  await expect(page.locator("#msg")).toHaveText("Try again! One more each time!");
  await expect.poll(() => said(page)).toEqual(["try-again", "one-more", "n-1", "n-2", "n-3"]);
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "4").click();
  await expect(tower(page, 3).locator(".brick")).toHaveCount(4);
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.locator("#next").click();
  await expect(page.locator("#prompt")).toHaveText("What's missing?");
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "2").click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "4").click();
  await expect(tower(page, 2)).toHaveClass(/revealed/);
  await expect(choice(page, "3")).toHaveAttribute("aria-label", "three, the answer");
  await expect(page.locator("#msg")).toHaveText("Here it is! Three. One less each time!");
});

test("keyboard: Down and Enter find the mix-up and pick a tower", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, "pattern-parade", { seed: 5 });
  await ask(page, OOPS, GROW);
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown");
  await expect(bead(page, 4)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#next")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.locator("#hintBtn").click();
  await expect(choice(page, "4")).toHaveClass(/hint/);
  await choice(page, "4").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

test("the new words exist in both voices", async () => {
  for (const c of ["make-same", "mixed-up", "new-one", "one-more", "one-less", "n-1", "n-6"])
    for (const v of ["audio", "audio-m"]) expect(clipExists(`/apps/pattern-parade/${v}/${c}.wav`), `${v}/${c}`).toBe(true);
});

for (const [w, h] of [[320, 568], [360, 640], [568, 320], [768, 1024]]) {
  test(`Hard's games fit ${w}×${h}, everything big enough to tap`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    await openApp(page, "pattern-parade", { seed: 5 });
    const out = [];
    for (const q of [{ type: "sounds", core: "ABC", skin: "shape", keys: ["star", "heart", "triangle"], sounds: ["clap", "stomp", "drum"] }, COPY, OOPS, { ...GROW, row: [2, 3, 4, 5] }, { type: "grow", row: [6, 5, 4, 3], gap: 1, colour: "green" }]) {
      await ask(page, q);
      for (const solved of [false, true]) {
        await page.evaluate((v) => {
          if (v) { if (!["oops", "grow"].includes(deck[0].type)) states[0].made = deck[0].type === "sounds" ? deck[0].soundSeq.slice(3).map((x) => x.k) : ["red", "red", "blue", "red", "red", "blue"]; states[0].solved = true; renderQuestion(); }
        }, solved);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/pp-${w}-${q.type}${q.gap || ""}${solved ? "-done" : ""}.png` });
        out.push(...(await page.evaluate(() => {
          const bad = [], seen = [...document.querySelectorAll("#strip, #make:not([hidden]), #choices .choice, #prompt, #msg, .buttons .btn, .arrow")].map((e) => [e.id || e.className, e.getBoundingClientRect()]);
          for (const [k, r] of seen) if (r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5) bad.push(`${k} off screen`);
          for (const b of document.querySelectorAll("#strip button, #choices button")) { const r = b.getBoundingClientRect(); if (r.width < 44 || r.height < 44) bad.push(`${b.className} ${r.width}×${r.height}`); }
          const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          seen.forEach(([k, a], i) => seen.slice(i + 1).forEach(([m, b]) => { if (hit(a, b)) bad.push(`${k} × ${m}`); }));
          return bad.map((x) => `${deck[0].type}: ${x}`);
        })));
      }
    }
    expect([...new Set(out)]).toEqual([]);
  });
}
