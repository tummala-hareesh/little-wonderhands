// The child's questions: tapped or typed, answered from hub/answers.js, on this device only.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { openHub, playedClips, ROOT } = require("../helpers");
const { load } = require("./load");
const { Buddy, CATALOGUE, box } = load();

test.describe("the tables", () => {
  test.skip(({ isMobile }) => isMobile, "file checks don't depend on the device; run once");

  test("each picture choice has six questions, and every row is short, unique and points at a real game", () => {
    const { BUDDY_QA: QA, BUDDY_FEELINGS: F } = box;
    for (const f of F) expect(QA.filter((x) => x.f === f.id && x.q).length, f.id).toBe(6);
    expect(new Set(QA.map((x) => x.id)).size).toBe(QA.length);
    for (const x of QA) {
      expect(!!x.q, x.id).toBe(!!x.e && !!x.f);
      expect(x.a.length, `${x.id}: short enough to listen to`).toBeLessThanOrEqual(90);
      if (x.game) expect(CATALOGUE.map((g) => g.id), x.id).toContain(x.game);
      if (x.q) expect(Buddy.know(x.q).id).toBe(x.id);
      for (const k of x.keys) expect(Buddy.know(k), `${x.id}: ${k}`).not.toBeNull();
    }
    expect(Object.keys(box.BUDDY_GAMES).sort()).toEqual(CATALOGUE.map((g) => g.id).sort());
  });

  for (const [q, id] of [
    ["why is teh sky blue", "sky"], ["whats a dinosor", "dinosaur"], ["where does the sun go", "night"], ["how do you make a rainbow", "rainbow"],
    ["why do we have to go to bed", "sleep"], ["are you real", "who"], ["i am sad", "sad"], ["there is a monster under my bed", "scared"],
    ["my dad hurts me", "hurt"], ["someone hit me and i am sad", "hurt"], ["how do planes fly", null], ["can I have a cookie", null], ["", null], [null, null], ["__proto__", null],
  ]) test(`“${q}” → ${id}`, () => { const x = Buddy.know(q); expect(x && x.id).toBe(id); });

  test("answers never leave the device", () => {
    const src = fs.readFileSync(path.join(ROOT, "hub", "answers.js"), "utf8");
    for (const bad of [/\bfetch\s*\(/, /XMLHttpRequest/, /https?:\/\//, /localStorage/]) expect(src).not.toMatch(bad);
  });
});

const heard = async (page, name) => expect.poll(async () => (await playedClips(page)).map((c) => c.split("/").pop())).toContain(`${name}.wav`);
const wait = (page) => page.clock.fastForward(700);
async function ask(page, made = true) {
  await openHub(page);
  if (made) await page.evaluate(() => localStorage.setItem("ll.buddy", '{"v":1,"name":"Maple"}'));
  await page.locator("#buddyBtn").click();
  await wait(page);
  await page.locator("#bdAsk").click();
  await wait(page);
  await heard(page, "buddy-ask-me");
}
const type = async (page, q) => { await page.locator("#bdWonder").fill(q); await page.keyboard.press("Enter"); await wait(page); };

test("tapping a picture says the question, then the answer, and offers its game", async ({ page }) => {
  await ask(page);
  await page.locator('[data-page="friends"]').click();
  await wait(page);
  await page.locator('[data-q="lost"]').click();
  await heard(page, "buddy-q-lost");
  await heard(page, "buddy-a-lost");
  await expect(page.locator(".bd-say")).toContainText("stay where you are");
  await wait(page);
  await page.locator('[data-game="town-helpers"]').click();
  await wait(page);
  await page.locator('[data-game="town-helpers"]').click();
  await expect(page).toHaveURL(/apps\/town-helpers/);
});

test("typing works: a known answer, a topic's game, and a kind “let's ask a grown-up”", async ({ page }) => {
  const out = [];
  await ask(page);
  page.on("request", (r) => { if (!/\.wav$/.test(r.url())) out.push(r.url()); });
  await type(page, "why is the sky blue?");
  await heard(page, "buddy-a-sky");
  await type(page, "shapes");
  await heard(page, "buddy-know-game");
  await expect(page.locator('[data-game="shape-friends"]')).toBeVisible();
  await type(page, "how do planes fly");
  await heard(page, "buddy-dont-know");
  await expect(page.locator(".bd-say")).toContainText("ask a grown-up");
  await expect(page.locator("[data-game]")).toHaveCount(0);
  await type(page, "<img src=x onerror=window.__bad=1>");
  expect(await page.evaluate(() => window.__bad)).toBeUndefined();
  expect(out, "nothing typed is sent").toEqual([]);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage })), "or kept").not.toMatch(/planes|sky/);
});

test("a first-time child can ask before making a buddy, and go back to making it", async ({ page }) => {
  await ask(page, false);
  await type(page, "are you real?");
  await heard(page, "buddy-a-who");
  await page.locator("#bdBack").click();
  await wait(page);
  await page.locator("#bdBack").click();
  await expect(page.locator('[data-tab="body"]')).toBeVisible();
});
