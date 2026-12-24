// Animal Detectives: Easy | Medium | Hard, the tricky animals, and Secret animal (ask a clue, cross off who it can't be).
// Golden rules R1-R5 (one retry, then lock), C1, C4, C5, C7, A3, P2.
const { test, expect } = require("@playwright/test");
const { openApp, clipExists, toggleSettings, skipIntro } = require("../helpers");
const TAP_GAP = 400;

const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
const suspect = (page, k) => page.locator(`.suspect[data-animal="${k}"]`);
const clue = (page, k) => page.locator(`#choices .choice[data-value="${k}"]`);
const said = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));
const clear = (page) => page.evaluate(() => { window.__clips.length = 0; });
const tap = async (l) => { await l.click({ force: true }); await l.page().waitForTimeout(TAP_GAP); };

/** A fixed line-up. Milk leaves bat, dolphin; then legs leaves the bat. */
const SECRET = { type: "secret", animal: "bat", suspects: ["owl", "dolphin", "bat", "penguin"], clues: ["milk", "legs", "feathers", "gills", "fly", "egg"] };
async function secret(page, items = [SECRET]) {
  await page.evaluate((items) => {
    stopAudio(); level = "hard"; deck = items; states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0;
  }, items);
}

test("levels: easy until a grown-up chooses, then remembered; Secret animal is only there on Hard", async ({ page }) => {
  await openApp(page, "animal-detectives", { seed: 3 });
  expect(await page.evaluate(() => level)).toBe("easy");
  await toggleSettings(page);
  await expect(chip(page, "level", "easy")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "mode", "secret")).toBeHidden();
  await chip(page, "level", "hard").click();
  await expect(page.locator("#levelNote")).toContainText("secret animal");
  await chip(page, "mode", "secret").click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "secret"))).toBe(true);
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => level)).toBe("hard");
  await toggleSettings(page);
  await chip(page, "mode", "secret").click();
  await chip(page, "level", "medium").click();
  await expect(chip(page, "mode", "secret")).toBeHidden();
  await expect(chip(page, "mode", "both")).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => [mode, deck.some((q) => q.type === "secret")])).toEqual(["both", false]);
});

test("Hard rounds are sound: tricky animals, and line-ups the clues can always settle", async ({ page }) => {
  await openApp(page, "animal-detectives", { seed: 3 });
  const problems = await page.evaluate(() => {
    const out = [];
    level = "hard";
    for (let r = 0; r < 150; r++) for (const m of ["quiz", "secret", "both"]) for (const n of [4, 6, 8]) {
      mode = m; roundSize = n;
      const d = makeDeck();
      if (d.length !== n || new Set(d.map((q) => q.type + q.animal)).size !== n) out.push(`${m}/${n}: size or repeats`);
      const s = d.filter((q) => q.type === "secret");
      if (s.length !== (m === "secret" ? n : m === "both" ? n / 2 : 0)) out.push(`${m}/${n}: ${s.length} secrets`);
      if (s.length && (s[0].suspects.length !== 3 || s.at(-1).suspects.length !== 4)) out.push("three, then four");
      for (const q of d) {
        if (q.type === "quiz") {
          const a = animalOf(q.animal);
          if (!a.tricky || q.choices.length !== 3 || !q.choices.includes(a.group) || (a.looks && !q.choices.includes(a.looks))) out.push(`${a.k}: ${q.choices}`);
          continue;
        }
        // Whatever clues the child asks, the line-up ends with just the secret animal.
        const st = freshState();
        let asked = 0;
        while (st.off.length < q.suspects.length - 1) {
          const on = offered(q, st);
          if (!on.length || on.length > 3) { out.push(`${q.animal} in ${q.suspects}: ${on.length} clues`); break; }
          if (!asked && on.length < 2) out.push("nothing to choose");
          st.now = on[Math.floor(Math.random() * on.length)];
          st.asked.push(st.now); asked++;
          const gone = ruledOut(q, st);
          if (!gone.length || gone.includes(q.animal)) out.push(`${st.now}: crosses off ${gone}`);
          st.off.push(...gone); st.now = null;
        }
      }
    }
    return [...new Set(out)].slice(0, 10);
  });
  expect(problems).toEqual([]);
});

test("what is true of each suspect fits its group", async ({ page }) => {
  await openApp(page, "animal-detectives");
  const bad = await page.evaluate(() => Object.entries(SUSPECTS).filter(([k, s]) => {
    const g = animalOf(k).group, has = (c) => s.has.includes(c);
    return has("milk") !== (g === "mammal") || has("feathers") !== (g === "bird") || has("gills") !== (g === "fish") ||
      (g === "mammal" && has("egg")) || (g === "bird" && !has("egg")) || s.has.some((c) => !clueOf(c) || (s.unsure || []).includes(c));
  }).map(([k]) => k));
  expect(bad).toEqual([]);
  expect(await page.evaluate(() => [hasClue("bat", "fly"), hasClue("penguin", "fly"), hasClue("whale", "gills"), hasClue("whale", "legs")])).toEqual([true, false, false, false]);
});

test("Secret animal: ask, cross off, ask again, found", async ({ page }) => {
  await openApp(page, "animal-detectives", { seed: 3 });
  await secret(page);
  await expect(page.locator("#prompt")).toHaveText("Who is the secret animal? Ask a clue!");
  await expect(page.locator("#choices .choice")).toHaveCount(3);
  await page.locator("#sayBtn").click();
  await expect.poll(() => said(page)).toEqual(["ask-clue", "ask-milk", "ask-legs", "ask-feathers"]);
  await clear(page);
  await tap(clue(page, "milk"));
  await expect(page.locator("#prompt")).toHaveText("Yes! Its baby drinks milk.");
  await expect(page.locator("#msg")).toHaveText("Tap the animals it can't be!");
  await expect.poll(() => said(page)).toEqual(["yes-milk", "cross-off"]);
  await tap(suspect(page, "owl"));
  await expect(suspect(page, "owl")).toHaveClass(/off/);
  await expect(suspect(page, "owl")).toHaveAttribute("aria-label", "owl, crossed off");
  await clear(page);
  await tap(suspect(page, "penguin"));
  await expect(page.locator("#prompt")).toHaveText("Ask another clue!");
  await expect.poll(async () => (await said(page))[0]).toBe("next-clue");
  await tap(clue(page, "legs"));
  await clear(page);
  await tap(suspect(page, "dolphin"));
  await expect(suspect(page, "bat")).toHaveClass(/done/);
  await expect(page.locator("#prompt")).toHaveText("A bat is a mammal!");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["clue-bat", "a-bat", "is-a", "grp-mammal"]);
});

test("Secret animal: tapping one that fits says why it stays; a second one locks and shows the secret", async ({ page }) => {
  await openApp(page, "animal-detectives", { seed: 3 });
  await secret(page);
  await tap(clue(page, "milk"));
  await clear(page);
  await tap(suspect(page, "dolphin"));
  await expect(page.locator("#msg")).toHaveText("Try again! Its baby drinks milk too. Keep this one!");
  await expect.poll(() => said(page)).toEqual(["try-again", "a-dolphin", "too-milk"]);
  await tap(suspect(page, "dolphin")); // kept: counts for nothing
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await clear(page);
  await tap(suspect(page, "bat"));
  await expect(suspect(page, "bat")).toHaveClass(/answer/);
  await expect(suspect(page, "bat")).toHaveAttribute("aria-label", "bat, the secret animal");
  await expect(page.locator("#msg")).toHaveText("Here it is! A bat is a mammal!");
  await expect.poll(() => said(page)).toEqual(["here-it-is", "clue-bat", "a-bat", "is-a", "grp-mammal"]);
  await tap(suspect(page, "owl")); // locked
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
});

test("Secret animal: each clue is its own question, so a slip on the first doesn't lock the second", async ({ page }) => {
  await openApp(page, "animal-detectives", { seed: 3 });
  await secret(page);
  await tap(clue(page, "milk"));
  await tap(suspect(page, "bat"));
  await tap(suspect(page, "owl"));
  await tap(suspect(page, "penguin"));
  await tap(clue(page, "legs"));
  await tap(suspect(page, "bat"));
  expect(await page.evaluate(() => [states[0].tries, states[0].lost])).toEqual([1, false]);
  await tap(suspect(page, "dolphin"));
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("Secret animal: an animal tapped before any clue just says its name; two quick taps ask one clue", async ({ page }) => {
  await openApp(page, "animal-detectives", { seed: 3 });
  await secret(page);
  await tap(suspect(page, "owl"));
  await expect.poll(async () => (await said(page)).slice(0, 2)).toEqual(["a-owl", "ask-clue"]);
  await page.evaluate(() => { askClue("milk"); askClue("legs"); });
  expect(await page.evaluate(() => [states[0].tries, states[0].asked])).toEqual([0, ["milk"]]);
});

test("Secret animal: Clue lights up the ones to cross off; coming back later keeps what was done", async ({ page }) => {
  await openApp(page, "animal-detectives", { seed: 3 });
  await secret(page, [SECRET, { type: "quiz", animal: "whale", choices: ["mammal", "bird", "fish"] }]);
  await page.locator("#hintBtn").click();
  await expect(page.locator("#choices .choice.hint")).toHaveCount(3);
  await tap(clue(page, "milk"));
  await page.locator("#hintBtn").click();
  await expect(page.locator(".suspect.hint")).toHaveCount(2);
  await tap(suspect(page, "owl"));
  await page.locator("#next").click();
  await tap(clue(page, "fish"));
  await expect(page.locator("#msg")).toHaveText("Try again! It lives in the sea, but it comes up to breathe air, and its baby drinks milk.");
  await tap(clue(page, "mammal"));
  await expect(page.locator("#prompt")).toHaveText("A whale is a mammal!");
  await page.locator("#back").click();
  await expect(suspect(page, "owl")).toHaveClass(/off/);
  await expect(page.locator("#prompt")).toHaveText("Yes! Its baby drinks milk.");
});

test("Secret animal with the keyboard alone", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openApp(page, "animal-detectives", { seed: 3 });
  await secret(page);
  await page.keyboard.press("1"); // milk
  await expect(suspect(page, "owl")).toBeFocused();
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("Enter");
  await expect(suspect(page, "owl")).toHaveClass(/off/);
  await expect(suspect(page, "dolphin")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(suspect(page, "penguin")).toBeFocused();
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("Enter");
  await expect(clue(page, "legs")).toBeFocused();
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("2"); // dolphin
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#next")).toBeFocused();
});

test("the new words exist in both voices", async ({ page }) => {
  await openApp(page, "animal-detectives");
  const names = await page.evaluate(() => [...CLUES.flatMap((c) => ["ask", "yes", "not", "too", "nor"].map((s) => `${s}-${c.k}`)), "ask-clue", "next-clue", "cross-off", "a-whale", "clue-whale"]);
  for (const c of names) for (const v of ["audio", "audio-m"]) expect(clipExists(`/apps/animal-detectives/${v}/${c}.wav`), `${v}/${c}`).toBe(true);
});

for (const [w, h] of [[320, 568], [360, 640], [568, 320], [768, 1024]]) {
  test(`Secret animal fits ${w}×${h}, asking, crossing off and done`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    await openApp(page, "animal-detectives", { seed: 3 });
    for (const size of [3, 4]) for (const step of ["ask", "cross", "try", "done", "lost"]) {
      await secret(page, [{ ...SECRET, suspects: SECRET.suspects.slice(0, size) }]);
      const bad = await page.evaluate((step) => {
        const st = states[0];
        if (step === "cross" || step === "try") { st.asked = ["egg"]; st.now = "egg"; }
        if (step === "done") st.solved = true;
        if (step === "lost") st.lost = true;
        renderQuestion();
        if (step === "try") $("msg").textContent = `Try again! ${clueOf("egg").nor}`;
        document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) {} });
        const out = [], seen = [...document.querySelectorAll("#prompt, .suspect, #word, #msg, #choices > *, .buttons .btn, .arrow")]
          .map((e) => [e.dataset.animal || e.id || e.className, e.getBoundingClientRect(), e.tagName]).filter(([, r]) => r.width && r.height);
        const top = document.querySelector("header").getBoundingClientRect().bottom;
        for (const [k, r, tag] of seen) {
          if (r.left < 0 || r.right > innerWidth + 0.5 || r.top < top - 4 || r.bottom > innerHeight + 0.5) out.push(`${k} off screen ${Math.round(r.top)}-${Math.round(r.bottom)}`);
          if (tag === "BUTTON" && (r.width < 44 || r.height < 44)) out.push(`${k} small`);
        }
        const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        seen.forEach(([k, a], i) => seen.slice(i + 1).forEach(([m, b]) => { if (hit(a, b)) out.push(`${k} × ${m}`); }));
        return out;
      }, step);
      expect(bad, `${size} ${step}`).toEqual([]);
    }
  });
}
