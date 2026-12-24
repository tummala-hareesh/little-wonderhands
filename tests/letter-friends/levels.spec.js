// Letter Friends: Easy | Medium | Hard, and Hard's games: the letterbox, the odd one out, last sounds.
// Golden rules R1-R5 (one retry, then lock), C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp, toggleSettings, playedClips, clipExists, skipIntro } = require("../helpers");
const TAP_GAP = 400;

const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
const choice = (page, i) => page.locator(`#stage .choice[data-value="${i}"]`);
const said = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));
const clear = (page) => page.evaluate(() => { window.__clips.length = 0; });
const POST = { type: "post", l: "g", word: "goat", upper: false, choices: ["s", "g", "m"], answer: 1 };
const ODD = { type: "odd", l: "f", upper: false, choices: ["fish", "moon", "fox"], answer: 1 };
const LAST = { type: "last", l: "m", upper: false, choices: ["cat", "leaf", "drum"], answer: 2 };

async function ask(page, ...qs) {
  await page.evaluate((qs) => {
    stopAudio();
    level = "hard"; deck = qs; states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0;
  }, qs);
}

test.beforeEach(async ({ page }) => { await openApp(page, "letter-friends", { seed: 5 }); });

test("levels: today's big letters until a grown-up chooses, then remembered for this game", async ({ page }) => {
  expect(await page.evaluate(() => level)).toBe("easy");
  await toggleSettings(page);
  await expect(chip(page, "level", "easy")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "mode", "post")).toBeHidden();
  await chip(page, "level", "hard").click();
  await expect(page.locator("#levelNote")).toContainText("last sounds");
  for (const m of ["post", "odd", "last"]) {
    await chip(page, "mode", m).click();
    expect(await page.evaluate(() => [...new Set(deck.map((q) => q.type))])).toEqual([m]);
  }
  await chip(page, "level", "medium").click(); // a game that only Hard has gives way to Mix
  await expect(chip(page, "mode", "all")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "mode", "last")).toBeHidden();
  expect(await page.evaluate(() => deck.map((q) => q.type).slice(0, 4))).toEqual(["find", "match", "trace", "sound"]);
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("medium");
});

test("levels: the playroom's level is used when this game has none; an odd one is ignored", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("ll.level", "hard"));
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => [level, ...deck.map((q) => q.type).slice(0, 4)])).toEqual(["hard", "trace", "post", "odd", "last"]);
  await page.evaluate(() => localStorage.setItem("ll.level", "expert"));
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("easy");
});

test("letterbox: tapping the right one posts the picture; a miss says that letter's own sound", async ({ page }) => {
  await ask(page, POST);
  await expect(page.locator("#prompt")).toHaveText("Post the goat! Which letter does it start with?");
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["w-goat", "which-box"]);
  await clear(page);
  await choice(page, 0).click();
  await expect(choice(page, 0)).toHaveClass(/tried/);
  await expect.poll(() => said(page)).toEqual(["try-again", "l-s", "says", "s-s", "w-goat", "which-box"]);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await choice(page, 1).click();
  await expect(choice(page, 1)).toHaveClass(/done/);
  await expect(choice(page, 1)).toContainText("🐐"); // it sits in its letterbox
  await expect(page.locator("#mail")).toHaveCount(0);
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["w-goat", "starts-with", "s-g"]);
});

test("letterbox: the picture can be dragged too; let go beside the boxes it goes back, and a tap on it says its name", async ({ page }) => {
  await ask(page, POST);
  const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const mail = page.locator("#mail");
  await mail.click();
  await expect.poll(() => said(page)).toEqual(["w-goat"]);
  const from = await mid(mail);
  await page.mouse.move(...from); await page.mouse.down();
  await page.mouse.move(from[0] + 20, 3, { steps: 4 }); await page.mouse.up();
  expect(await mid(mail)).toEqual(from);
  expect(await page.evaluate(() => states[0].tries)).toBe(0);
  await page.mouse.move(...from); await page.mouse.down();
  await page.mouse.move(...(await mid(choice(page, 1))), { steps: 6 });
  await expect(choice(page, 1)).toHaveClass(/over/);
  await page.mouse.up();
  await expect(choice(page, 1)).toHaveClass(/done/);
  expect(await page.evaluate(() => [index, states[0].solved])).toEqual([0, true]);
});

test("odd one out: a miss says how that one starts; the second locks and says the pair and the odd one", async ({ page }) => {
  await ask(page, ODD);
  await expect(page.locator("#prompt")).toHaveText("Which one starts with a different sound?");
  await choice(page, 0).click();
  await expect.poll(() => said(page)).toEqual(["try-again", "w-fish", "starts-with", "s-f", "which-odd", "w-fish", "w-moon", "w-fox"]);
  await page.waitForTimeout(TAP_GAP);
  await clear(page);
  await choice(page, 2).click();
  await expect(choice(page, 1)).toHaveClass(/answer/);
  await expect(page.locator("#prompt")).toHaveText("Moon starts with M! Fish and fox start with F.");
  await expect.poll(() => said(page)).toEqual(["here-it-is", "w-fish", "and", "w-fox", "both-start", "s-f", "w-moon", "starts-with", "s-m"]);
  expect(await page.evaluate(() => [states[0].lost, states[0].solved])).toEqual([true, false]);
});

test("last sound: asked by sound, every picture is named, and a miss says how that one ends", async ({ page }) => {
  await ask(page, LAST);
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["l-m", "says", "s-m", "which-ends", "w-cat", "w-leaf", "w-drum"]);
  await clear(page);
  await choice(page, 0).click();
  await expect.poll(async () => (await said(page)).slice(0, 4)).toEqual(["try-again", "w-cat", "ends-with", "s-t"]);
  await page.waitForTimeout(TAP_GAP);
  await choice(page, 2).click();
  await expect(page.locator("#prompt")).toHaveText("Drum ends with M!");
});

test("Hard with the keyboard: arrows move, Enter picks, digits too; Help me points at the answer", async ({ page }) => {
  await ask(page, POST, LAST);
  await page.locator("#hintBtn").click();
  await expect(choice(page, 1)).toHaveClass(/hint/);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  if (!(await choice(page, 1).evaluate((e) => e === document.activeElement))) await choice(page, 1).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("3");
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

test("Hard plays with no missing clips, in both voices", async ({ page }) => {
  await ask(page, POST, ODD, LAST);
  for (const v of ["girl", "boy"]) {
    await page.evaluate((x) => { document.getElementById("voice").value = x; index = 0; }, v);
    for (let i = 0; i < 3; i++) { await page.evaluate((i) => { index = i; renderQuestion(); sayPrompt(); }, i); await page.waitForTimeout(150); }
  }
  const clips = await playedClips(page);
  expect(clips.some((c) => c.includes("/audio-m/"))).toBe(true);
  expect(clips.filter((c) => !clipExists(c))).toEqual([]);
});

for (const [w, h] of [[320, 568], [360, 640], [568, 320], [768, 1024]]) {
  test(`Hard fits ${w}×${h}, targets big enough to tap`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    for (const q of [POST, ODD, LAST]) for (const locked of [false, true]) {
      await ask(page, q);
      if (locked) await page.evaluate(() => { states[0].lost = true; renderQuestion(); });
      const bad = await page.evaluate(() => {
        const out = [], seen = [...document.querySelectorAll("#prompt, #mail, #stage .parent, #stage .choice, #msg, .buttons .btn, .arrow")].map((e) => [e.id || e.className, e.getBoundingClientRect()]);
        for (const [k, r] of seen) {
          if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5) out.push(`${k} off screen`);
          if (/choice|mail/.test(k) && Math.min(r.width, r.height) < 44) out.push(`${k} ${r.width}×${r.height}`);
        }
        const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        seen.forEach(([k, a], i) => seen.slice(i + 1).forEach(([m, b]) => { if (hit(a, b)) out.push(`${k} × ${m}`); }));
        if (new Set([...document.querySelectorAll("#stage .choice")].map((e) => Math.round(e.getBoundingClientRect().top))).size > 1) out.push("choices wrap");
        return out;
      });
      expect(bad, `${q.type}${locked ? " locked" : ""}`).toEqual([]);
    }
  });
}
