// The cheer for a right answer: short, simple, and never stuck, in every game and every browser engine
// (Chrome and Edge, Firefox, Safari), with animations on. The other tests run with animations off.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { openApp, toggleSettings, ROOT } = require("../helpers");

const read = (id) => fs.readFileSync(path.join(ROOT, "apps", id, "index.html"), "utf8");
const GAMES = fs.readdirSync(path.join(ROOT, "apps")).filter((id) =>
  fs.existsSync(path.join(ROOT, "apps", id, "index.html")) && !/http-equiv="refresh"/.test(read(id)));
const START = "/* ---------- cheer (the same in every game) ---------- */\n";
const END = "/* ---------- end cheer ---------- */\n";
const blocks = (id) => read(id).split(START).slice(1).map((s) => s.slice(0, s.indexOf(END)));

test("every game carries the same cheer: moved by the browser, not by a script on every frame", () => {
  const first = blocks(GAMES[0]);
  expect(first).toHaveLength(2);
  for (const id of GAMES) {
    expect(blocks(id), `${id}'s cheer matches ${GAMES[0]}'s`).toEqual(first);
    expect(read(id), `${id}: no canvas to redraw`).not.toMatch(/<canvas|getContext/);
  }
  const frames = first[0].match(/@keyframes burstOut \{(.*)\}/)[1];
  expect([...frames.matchAll(/([a-z-]+):/g)].map((m) => m[1]).filter((p) => !["transform", "opacity"].includes(p))).toEqual([]);
  expect(first[0]).not.toMatch(/infinite|filter|box-shadow/);
  expect(first[1]).not.toMatch(/requestAnimationFrame|animationend/);
});

// Games that open on something to watch or get ready for: go to a question first.
const QUESTIONS = { "animal-detectives": "quiz", "cloud-makers": "quiz", "shape-friends": "find" };

for (const id of GAMES) {
  test(`${id}: a right answer cheers once, clears itself, and the next question comes at once`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openApp(page, id, { seed: 5 });
    if (QUESTIONS[id]) {
      await toggleSettings(page);
      await page.locator(`.chip[data-group="mode"][data-val="${QUESTIONS[id]}"]`).click();
      await toggleSettings(page);
    }
    if (id === "paper-pals") await page.evaluate(() => { mode = "fold"; openModel("dog"); });   // off the shelf
    if (id === "move-makers") await page.locator("#next").click();   // "Make some room!"
    if (id === "story-steps") await page.evaluate(() => { while (shelf || pageNow() >= 0) goNext(); });   // read to a question
    const dots = page.locator("#burst b");
    // As a right answer does it. World Explorer has no celebrate(); two of them take the clips to say.
    await page.evaluate(() => { if (typeof celebrate === "function") celebrate(celebrate.length ? [] : undefined); else burst(); });
    await expect(dots).toHaveCount(8);
    // Quick right answers never pile up.
    await page.evaluate(() => { for (let i = 0; i < 6; i++) burst(); });
    expect(await dots.count()).toBeLessThanOrEqual(8);
    // Gone in under 2 seconds (C8), and the page kept answering all the while.
    await expect(dots).toHaveCount(0, { timeout: 2000 });
    // ▶ works in the middle of a cheer.
    await page.evaluate(() => burst());
    const before = await page.evaluate(() => index);
    await page.locator("#next").click({ timeout: 3000 });
    await expect.poll(() => page.evaluate(() => index)).not.toBe(before);
    await expect(dots).toHaveCount(0, { timeout: 2000 });
    expect(errors).toEqual([]);
  });
}

test("with calm motion there is no cheer to see", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openApp(page, "sign-spotters", { seed: 5 });
  await page.evaluate(() => burst());
  await expect(page.locator("#burst b")).toHaveCount(0);
});
