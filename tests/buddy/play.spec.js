// The buddy in the playroom: making one, naming it, and its help with picking a game.
const { test, expect } = require("@playwright/test");
const { openHub, playedClips, clipExists } = require("../helpers");

const MADE = { v: 1, name: "Maple", body: "bear", colour: "green", eyes: "happy", extra: "tuque", mood: "brave" };
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("ll.buddy")));
const over = (page) => page.locator(".bd-over");
const spoken = (page) => page.evaluate(() => window.__spoken.slice());
const heard = async (page, name) => expect.poll(async () => (await playedClips(page)).map((c) => c.split("/").pop())).toContain(`${name}.wav`);

async function open(page, { made = MADE, store = {}, ...opts } = {}) {
  await page.addInitScript((s) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    for (const k in s) if (s[k]) localStorage.setItem(k, s[k]);
  }, { "ll.buddy": made && JSON.stringify(made), ...store });
  await openHub(page, opts);
  await page.locator("#buddyBtn").click();
  await expect(over(page)).toBeVisible();
  await wait(page);
}
/** Past the pause that keeps a double-tap from landing on the next screen. */
const wait = (page, ms = 700) => page.clock.fastForward(ms);

test("first time: the maker opens, says hello, and two taps on ✓ keep the starter buddy", async ({ page }) => {
  await open(page, { made: null });
  await heard(page, "buddy-hi");
  await page.locator("#bdYes").click();
  await wait(page);
  await page.locator("#bdYes").click();
  await expect(page.locator("[data-feel]").first()).toBeVisible();
  expect(await saved(page)).toMatchObject({ body: "robot", colour: "blue", name: "" });
});

test("every part can be picked: it is said, shown right away, and kept", async ({ page }) => {
  await open(page, { made: null });
  const picks = { body: "octopus", colour: "pink", eyes: "glasses", extra: "crown", mood: "silly" };
  for (const [tab, id] of Object.entries(picks)) {
    await page.locator(`[data-tab="${tab}"]`).click();
    const before = await page.locator(".bd-pic").innerHTML();
    await page.locator(`[data-pick="${id}"]`).click();
    await expect(page.locator(`[data-pick="${id}"]`)).toHaveAttribute("aria-pressed", "true");
    expect(await page.locator(".bd-pic").innerHTML(), tab).not.toBe(before);
    await heard(page, `buddy-${tab}-${id}`);
  }
  await page.locator("#bdYes").click();
  await wait(page);
  await page.locator('[data-name="Noodle"]').click();
  await heard(page, "buddy-n-noodle");
  await page.locator("#bdYes").click();
  expect(await saved(page)).toEqual({ v: 1, name: "Noodle", ...picks });
  await page.locator("#bdClose").click();
  await expect(page.locator("#buddyBtn")).toHaveAttribute("aria-label", /Noodle/);
  await expect(page.locator("#buddyBtn .bd-m-silly")).toBeVisible();
});

test("🎲 always changes the buddy", async ({ page }) => {
  await open(page, { made: null });
  for (let i = 0; i < 5; i++) {
    const was = await page.locator(".bd-pic").innerHTML();
    await page.locator("#bdDice").click();
    expect(await page.locator(".bd-pic").innerHTML()).not.toBe(was);
  }
  await heard(page, "buddy-surprise");
});

test("↺ asks once more, then deletes the buddy; waiting changes nothing", async ({ page }) => {
  await open(page);
  await page.locator("#bdMake").click();
  await page.locator("#bdOver").click();
  await expect(page.locator(".bd-say")).toContainText("Tap again");
  await page.clock.fastForward(4_100);
  await page.locator("#bdOver").click();
  expect(await saved(page)).toMatchObject({ name: "Maple" });
  await page.locator("#bdOver").click();
  expect(await saved(page)).toBeNull();
  await expect(page.locator(".bd-say")).not.toContainText("Maple");
});

test("typing a name takes a grown-up's 2-second hold; it is trimmed to 12 and said by the device", async ({ page }) => {
  await open(page, { made: null });
  await page.locator("#bdYes").click();
  const hold = page.locator("#bdHold");
  await hold.click();
  await expect(page.locator("#bdName")).toHaveCount(0);
  await heard(page, "buddy-name-help");
  await hold.dispatchEvent("pointerdown", { button: 0 });
  await page.clock.fastForward(2_100);
  const input = page.locator("#bdName");
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("maxlength", "12");
  await page.evaluate(() => { document.getElementById("bdName").value = "  <i>Bo</i> the Great "; });
  await page.locator(".bd-ok").click();
  await expect(page.locator(".bd-say b")).toHaveText("<i>Bo</i> th");
  await expect.poll(() => spoken(page)).toContain("<i>Bo</i> th");
  await wait(page);
  await page.locator("#bdYes").click();
  expect((await saved(page)).name).toBe("<i>Bo</i> th");
});

test("a made buddy asks what you feel like, then offers up to 3 games that fit", async ({ page }) => {
  await open(page);
  await heard(page, "buddy-hello-brave");
  await heard(page, "buddy-ask");
  const feels = await page.evaluate(() => Buddy.feelings().map((f) => f.id));
  await expect(page.locator("[data-feel]")).toHaveCount(feels.length);
  expect(feels.length).toBeGreaterThanOrEqual(5);
  for (const id of feels) {
    await page.locator(`[data-feel="${id}"]`).click();
    await heard(page, `buddy-feel-${id}`);
    const fit = await page.evaluate((id) => Buddy.suggest(id).map((g) => g.id), id);
    const shown = await page.locator("[data-game]").evaluateAll((b) => b.map((x) => x.dataset.game));
    expect(shown.length).toBe(Math.min(3, fit.length));
    for (const g of shown) expect(fit).toContain(g);
    await wait(page);
    await page.locator("#bdBack").click();
    await wait(page);
  }
});

test("first tap says the game's name, second opens it, and a double-tap only picks", async ({ page }) => {
  await open(page);
  await page.locator('[data-feel="numbers"]').click();
  await wait(page);
  const game = page.locator("[data-game]").first(), id = await game.getAttribute("data-game");
  await game.dblclick();
  await expect(page).toHaveURL(/\/micro-apps\/index\.html$/);
  await expect(game).toHaveAttribute("aria-pressed", "true");
  await heard(page, `app-${id}`);
  await wait(page);
  await game.click();
  await expect(page).toHaveURL(new RegExp(`/apps/${id}/index\\.html$`));
  await page.goBack();
  await expect(over(page)).toBeHidden();
  await expect(page.locator("#grid .tile").first()).toBeVisible();
});

test("🔁 goes through every game of the choice", async ({ page }) => {
  await open(page);
  await page.locator('[data-feel="numbers"]').click();
  const want = await page.evaluate(() => Buddy.suggest("numbers").map((g) => g.id).sort());
  const seen = new Set();
  for (let i = 0; i < Math.ceil(want.length / 3); i++) {
    for (const g of await page.locator("[data-game]").evaluateAll((b) => b.map((x) => x.dataset.game))) seen.add(g);
    await page.locator("#bdMore").click();
  }
  expect([...seen].sort()).toEqual(want);
});

test("games not played lately come first", async ({ page }) => {
  await openHub(page);
  const [ids, first] = await page.evaluate(() => {
    const all = Buddy.suggest("numbers").map((g) => g.id), keep = all[2], d = new Date();
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    localStorage.setItem("ll.plays", JSON.stringify({ v: 1, days: { [k]: Object.fromEntries(all.filter((x) => x !== keep).map((x) => [x, { rounds: 1, stars: 1 }])) } }));
    return [keep, Array.from({ length: 10 }, () => Buddy.suggest("numbers")[0].id)];
  });
  expect(new Set(first)).toEqual(new Set([ids]));
});

test("prints and crafts: it asks for a grown-up, with no link and nothing to type", async ({ page }) => {
  await open(page);
  await page.locator("#bdGrown").click();
  await expect(page.locator(".bd-say")).toContainText("Ask a grown-up to hold the ⚙️ button!");
  await heard(page, "buddy-grown-up");
  expect(await over(page).locator("a, input").count()).toBe(0);
});

for (const voice of ["girl", "boy"]) {
  test(`the whole way through in the ${voice} voice plays only clips that exist`, async ({ page }) => {
    await open(page, { made: null, store: { "ll.hub.voice": voice } });
    for (const t of ["colour", "eyes", "extra", "mood"]) { await page.locator(`[data-tab="${t}"]`).click(); await page.locator("[data-pick]").nth(1).click(); await heard(page, `buddy-tab-${t}`); }
    await page.locator("#bdYes").click(); await wait(page);
    await page.locator("[data-name]").first().click(); await page.locator("#bdYes").click(); await wait(page);
    await heard(page, "buddy-ask");
    await page.locator("[data-feel]").first().click(); await wait(page);
    await page.locator("[data-game]").first().click();
    await heard(page, "buddy-again");
    const clips = await playedClips(page);
    expect(clips.filter((c) => !c.startsWith(voice === "boy" ? "/hub/audio-m/" : "/hub/audio/"))).toEqual([]);
    expect(clips.filter((c) => !clipExists(c))).toEqual([]);
    expect(await spoken(page)).toEqual([]);
  });
}

test("a clip that won't play and a device voice both say the same words", async ({ page }) => {
  await open(page, { failClips: true });
  await expect.poll(() => spoken(page)).toEqual(["Ta-da! I'm ready for an adventure!", "What do you feel like doing?"]);
});

test("keyboard: opens with Enter, arrows move, Tab stays inside, Esc closes and gives focus back", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await openHub(page);
  await page.evaluate((m) => localStorage.setItem("ll.buddy", JSON.stringify(m)), MADE);
  await page.locator("#buddyBtn").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-feel]").first()).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("[data-feel]").nth(1)).toBeFocused();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.querySelector(".bd-over").contains(document.activeElement))).toBe(true);
  }
  await expect(page.locator("main")).toHaveAttribute("inert", "");
  await page.keyboard.press("Escape");
  await expect(over(page)).toBeHidden();
  await expect(page.locator("main")).not.toHaveAttribute("inert", "");
  await expect(page.locator("#buddyBtn")).toBeFocused();
});

test("blocked storage and a broken saved buddy never stop it", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => { Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } }); });
  await openHub(page);
  await page.locator("#buddyBtn").click();
  await page.locator('[data-pick="cat"]').click();
  await page.locator("#bdYes").click(); await wait(page);
  await page.locator('[data-name="Mango"]').click();
  await page.locator("#bdYes").click();
  await expect(page.locator(".bd-say")).toContainText("Mango");
  await page.locator("#bdClose").click();
  await expect(page.locator("#buddyBtn")).toHaveAttribute("aria-label", /Mango/);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => Buddy.svg({ body: "<script>", colour: 7, name: "<x>" }, 48))).not.toMatch(/script|<x>/);
});

test("the playroom works without the buddy's script", async ({ page }) => {
  await page.route("**/hub/buddy.js", (r) => r.abort());
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.clock.install();
  await page.goto("/micro-apps/index.html");
  await page.locator("#grid .tile").first().click();
  await expect(page.locator("#go")).toBeVisible();
  await expect(page.locator("#buddyBtn")).toBeHidden();
  expect(errors).toEqual([]);
});
