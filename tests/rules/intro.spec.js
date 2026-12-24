// The quick intro every game opens with: what we will learn, said once, then the first question by itself.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { prepare, openApp, playedClips, fitProblems, ROOT } = require("../helpers");

const GAMES = fs.readdirSync(path.join(ROOT, "apps")).filter((id) => {
  const f = path.join(ROOT, "apps", id, "index.html");
  return fs.existsSync(f) && !/http-equiv="refresh"/.test(fs.readFileSync(f, "utf8"));
});
const START = "/* ---------- quick intro (the same in every game) ---------- */\n";
const END = "/* ---------- end quick intro ---------- */\n";
const read = (id) => fs.readFileSync(path.join(ROOT, "apps", id, "index.html"), "utf8");
function blocks(id) {
  const s = read(id), out = [];
  for (let a = s.indexOf(START); a >= 0; a = s.indexOf(START, a + 1)) out.push(s.slice(a, s.indexOf(END, a) + END.length));
  return out;
}

test("every game carries the same quick intro, with its own short words and pictures", () => {
  const first = blocks(GAMES[0]), said = new Set();
  expect(first).toHaveLength(2);
  for (const id of GAMES) {
    expect(blocks(id), `${id}'s intro matches ${GAMES[0]}'s`).toEqual(first);
    const m = read(id).match(/^const INTRO = \{ pics: "([^"]+)", say: "([^"]+)" \};$/m);
    expect(m, id).not.toBeNull();
    expect(m[1].split(" "), id).toHaveLength(3);
    expect(m[1], `${id}: pictures, not letters`).not.toMatch(/[A-Za-z0-9]|[\u{1F520}-\u{1F524}]/u);
    expect(m[2].split(" ").length, `${id}: short`).toBeLessThanOrEqual(17);
    said.add(m[2]);
  }
  expect(said.size).toBe(GAMES.length);
});

/** Sound that plays until the test ends it, or that the browser refuses before a touch. */
const sound = (page, how) => page.addInitScript((how) => {
  HTMLMediaElement.prototype.play = function () {
    window.__clips.push(new URL(this.src).pathname);
    window.__now = this;
    return how === "refused" && !window.__touched ? Promise.reject(new DOMException("touch first", "NotAllowedError")) : Promise.resolve();
  };
  addEventListener("click", () => { window.__touched = true; }, true);
}, how);
const last = async (page) => (await playedClips(page)).pop();

for (const id of GAMES) {
  test.describe(id, () => {
    test("says what we will learn, keeps the game still, then asks the first question by itself", async ({ page }) => {
      await prepare(page);
      await sound(page, "long");
      await page.goto(`/apps/${id}/index.html`);
      const card = page.locator("#intro");
      await expect(card).toBeVisible();
      await expect(card.locator("p")).toHaveText(await page.evaluate(() => INTRO.say));
      await expect(card.locator("h2")).toHaveText(await page.locator("h1").textContent());
      await expect(page.locator("#introGo")).toBeFocused();
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(1200);
      expect(await last(page), "nothing talks over it").toBe(`/apps/${id}/audio/intro.wav`);
      expect(await page.evaluate(() => index), "the game's keys rest").toBe(0);
      expect(await page.evaluate(() => [...document.body.children].filter((n) => n.id !== "intro" && !/SCRIPT|STYLE/.test(n.tagName)).every((n) => n.hasAttribute("inert")))).toBe(true);
      await page.evaluate(() => window.__now.dispatchEvent(new Event("ended")));
      await expect(card).toHaveCount(0);
      expect(await last(page), "the first question").not.toContain("intro");
      expect(await page.locator("[inert]").count()).toBe(0);
    });

    test("fits small phones both ways, and ▶ starts at once", async ({ page, isMobile }) => {
      test.skip(isMobile, "sizes are set in the test; run once");
      await prepare(page);
      await sound(page, "long");
      for (const [width, height] of [[320, 568], [568, 320]]) {
        await page.setViewportSize({ width, height });
        await page.goto(`/apps/${id}/index.html`);
        expect(await fitProblems(page, ["#intro .intro-pics", "#intro h2", "#intro p", "#introGo"], "#introGo"), `${width}x${height}`).toEqual([]);
      }
      await page.locator("#introGo").click();
      await expect(page.locator("#intro")).toHaveCount(0);
      expect(await last(page)).not.toContain("intro");
    });
  });
}

test("sound waiting for a first touch: the card stays, and ▶ starts with the question", async ({ page }) => {
  await prepare(page);
  await sound(page, "refused");
  await page.clock.install();
  await page.goto("/apps/shape-friends/index.html");
  await page.clock.fastForward(60_000);
  await expect(page.locator("#intro")).toBeVisible();
  const n = (await playedClips(page)).length;
  await page.locator("#intro p").click();   // a touch beside ▶ lets the words be heard
  expect((await playedClips(page)).slice(n)).toEqual(["/apps/shape-friends/audio/intro.wav"]);
  await page.locator("#introGo").click();
  await expect(page.locator("#intro")).toHaveCount(0);
  expect(await last(page)).not.toContain("intro");
});

test("without the clip the device voice says it, and the game still goes on", async ({ page }) => {
  await prepare(page, { failClips: true });
  await page.clock.install();
  await page.goto("/apps/shape-friends/index.html");
  await expect.poll(() => page.evaluate(() => window.__spoken)).toContain(await page.evaluate(() => INTRO.say));
  await page.clock.fastForward(12_500);
  await expect(page.locator("#intro")).toHaveCount(0);
});

test("Esc skips it, a new level doesn't bring it back, and nothing is stored", async ({ page }) => {
  await openApp(page, "shape-friends", { intro: true });
  if (await page.locator("#intro").count()) await page.keyboard.press("Escape");
  await expect(page.locator("#intro")).toHaveCount(0);
  await page.evaluate(() => document.querySelector('.chip[data-val="hard"]').click());
  await expect(page.locator("#intro")).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys({ ...localStorage, ...sessionStorage }).filter((k) => /intro/.test(k)))).toEqual([]);
});
