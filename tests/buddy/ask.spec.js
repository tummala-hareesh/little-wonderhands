// The ask box: Buddy.ask(text) on its own (no browser), then the box itself on a small grown-ups page.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { prepare, ROOT } = require("../helpers");
const { load } = require("./load");
const QUESTIONS = require("./questions");

const names = (a) => [...a.items, ...a.steps].map((x) => x.name).join("; ");
/** Every link in an answer, "Try … instead" links included. */
const hrefs = (a) => [...a.items, ...a.steps, ...a.links, ...(a.also || [])].flatMap((x) => [x.href, x.instead && x.instead.href]).filter(Boolean);
const onDisk = (href) => fs.existsSync(path.join(ROOT, href.replace(/[?#].*$/, "")));

// Two games as other rounds may add them: one without any extras.
const FEELING = { id: "feeling-x", e: "😊", name: "Feeling X", ages: "3–6", skills: "Naming feelings, kind words", k: ["C14.1", "C15.4"],
  find: ["feelings", "sad", "angry", "calm", "friends"], href: "apps/feeling-x/index.html", extras: null, prints: [], activities: [], crafts: [], book: null };
const PLAIN_MATH = { ...FEELING, id: "sums-x", name: "Sums X", skills: "Tens and ones", k: ["A7.9"], find: ["abacus", "tens", "ones"], href: "apps/sums-x/index.html" };

test.describe("Buddy.ask", () => {
  test.skip(({ isMobile }) => isMobile, "no browser needed; run once");
  const { Buddy, CATALOGUE, FIRST } = load();
  const ask = (q, catalogue = FIRST) => Buddy.ask(q, { catalogue });

  for (const [q, intent, game, word] of QUESTIONS) {
    test(`“${q}” → ${intent}${game ? ` · ${game}` : ""}`, () => {
      const a = ask(q);
      expect(a.intent).toBe(intent);
      if (game) expect(a.games[0]).toBe(game);
      if (word) expect(names(a)).toContain(word);
      expect(a.text.length, "short").toBeLessThan(260);
      expect(a.chips.length).toBeGreaterThan(2);
      for (const h of hrefs(a)) expect(onDisk(h), h).toBe(true);
    });
  }

  test("every topic answer has the four steps in order, each linked or said plainly", () => {
    for (const g of CATALOGUE) {
      const a = ask(g.name, CATALOGUE);
      expect(a.games[0], g.name).toBe(g.id);
      expect(a.steps.map((s) => s.step)).toEqual(["Play", "Print", "Do it together", "Build it together"]);
      expect(a.steps[0].href).toBe(g.href);
      const [, p, t, b] = a.steps;
      for (const [step, list] of [[p, g.prints], [t, g.activities], [b, g.crafts]]) {
        if (list.length) { expect(list.map((x) => x.name)).toContain(step.name); expect(step.href).toBeTruthy(); }
        else { expect(step.href).toBeNull(); expect(step.name).toMatch(/^No .* yet$/); }
      }
      if (g.prints.length) expect(p.href).toMatch(/extras\/print-[a-z0-9-]+\.html$/);
      if (g.activities.length) expect(t.href).toBe(`${g.extras}?print=${g.activities.find((x) => x.name === t.name).slug}`);
      for (const h of hrefs(a)) expect(onDisk(h), h).toBe(true);
    }
  });

  test("a game without extras says so and points to the nearest topic that has them, never to a far one", () => {
    const near = ask("abacus", [...FIRST, PLAIN_MATH]);
    expect(near.games).toEqual(["sums-x"]);
    expect(near.steps[1]).toMatchObject({ name: "No prints yet", href: null, instead: { game: expect.any(String), href: expect.stringContaining("print-") } });
    const far = ask("angry", [...FIRST, FEELING]);
    expect(far.games).toEqual(["feeling-x"]);
    expect(far.steps.slice(1).map((s) => s.instead)).toEqual([null, null, null]);
  });

  test("new games join by their own words, and another word for a topic starts working", () => {
    expect(ask("tantrums").intent).toBe("unknown");
    expect(ask("tantrums", [...FIRST, FEELING]).games).toEqual(["feeling-x"]);
  });

  test("asked for a print, a game that has one goes before a better match that has none", () => {
    const letters = { ...FEELING, id: "letters-x", name: "Letters X", k: ["A2.1"], find: ["letters", "alphabet", "trace"] };
    expect(ask("trace letters", [...FIRST, letters]).games[0]).toBe("letters-x");
    const a = ask("print letters to trace", [...FIRST, letters]);
    expect([...a.games]).toEqual(["word-pictures", "letters-x"]);
    expect(a.steps[1].href).toContain("print-");
  });

  test("every game is found by each of its own search words", () => {
    for (const g of CATALOGUE) for (const w of g.find) {
      const a = ask(`something about ${w}`, CATALOGUE);
      if (!a.steps.length) continue; // a word such as "more" or "friends" alone can be too common to mean a topic
      const same = CATALOGUE.filter((x) => x.find.includes(w)).map((x) => x.id);
      expect(same.some((id) => a.games.includes(id)), `${g.id}: ${w} → ${a.games}`).toBe(true);
    }
  });

  test("a slip is read out, an unknown word is named, and nothing is made up", () => {
    expect(ask("shaeps").guess).toEqual([["shaeps", "shape"]]);
    const no = ask("dinosaurs");
    expect(no).toMatchObject({ intent: "unknown", games: [], steps: [], items: [] });
    expect(no.title).toContain("dinosaurs");
    // Short words that are real words themselves are not bent into a topic.
    // (A print or idea may really be called that, like the "Pattern train" print: then the answer names it.)
    for (const w of ["train", "plane", "store", "house"]) {
      const a = ask(w);
      expect(a.guess, w).toEqual([]);
      if (a.intent !== "unknown") expect(names(a).toLowerCase(), w).toContain(w);
    }
  });

  test("an age outside a game's range is said", () => {
    expect(ask("spelling for my 3-year-old").text).toContain("a bit early");
    expect(ask("counting for my 3 year old").text).not.toContain("early");
  });

  test("asked what to build, the print is the one that goes with the project", () => {
    let seen = 0;
    for (const g of CATALOGUE) for (const c of g.crafts) {
      const [, print, , build] = ask(`what can we build for ${g.name}? ${c.name}`, CATALOGUE).steps;
      if (!g.prints.some((p) => p.name === c.from)) continue;
      expect([build.name, print.name], c.name).toEqual([c.name, c.from]);
      seen++;
    }
    expect(seen).toBeGreaterThan(20);
  });

  test("what my child practised comes from this device's own play log", () => {
    const now = new Date(), day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const it = load({ "ll.plays": JSON.stringify({ v: 1, days: { [day]: { "number-pals": { rounds: 2, stars: 9 }, "shape-friends": { rounds: 3, stars: 4 } } } }) });
    const a = it.Buddy.ask("What has my child been practising?");
    expect([...a.games]).toEqual(["shape-friends", "number-pals"]);
    expect(a.items[1].note).toContain("2 rounds · Counting");
    expect(ask("What has my child been practising?").title).toContain("No rounds");
  });

  test("odd input never throws", () => {
    for (const q of ["", "   ", null, undefined, 42, "???", "<img src=x onerror=alert(1)>", "a".repeat(5000), "🐸🐸", "constructor", "__proto__", "toString"]) expect(ask(q).title).toBeTruthy();
  });

  test("it is never called AI or a person", () => {
    const src = fs.readFileSync(path.join(ROOT, "hub", "buddy.js"), "utf8");
    expect(ask("are you AI?").title).toMatch(/not a person and not AI/);
    for (const bad of [/\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /sendBeacon/, /getUserMedia/, /SpeechRecognition/, /https?:\/\//]) expect(src).not.toMatch(bad);
  });
});

/* ---------- the box on a page ---------- */
/** A small grown-ups page one folder deep, like practise-it-together/index.html. */
async function openAsk(page, store = {}) {
  await prepare(page);
  await page.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); }, store);
  const hub = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const tokens = hub.slice(hub.indexOf("/* ---------- design tokens"), hub.indexOf("/* ---------- end design tokens"));
  await page.route("**/try/index.html", (r) => r.fulfill({ contentType: "text/html", body:
    `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${tokens}body{background:var(--cream);font-family:sans-serif;margin:12px}</style><main id="ask"></main>` +
    `<script src="../hub/catalogue.js"></script><script src="../hub/answers.js"></script><script src="../hub/buddy.js"></script><script>Buddy.mountAsk(document.getElementById("ask"), { base: "../" })</script>` }));
  await page.goto("/try/index.html");
}

test("typing a question shows the answer with links that open", async ({ page }) => {
  await openAsk(page);
  await page.getByLabel("Ask the buddy").fill("What can I print for numbers?");
  await page.keyboard.press("Enter");
  const box = page.locator(".bd-answer");
  await expect(box.locator("h3")).toHaveText("Print “Numbers 1 to 10”");
  await expect(box.locator(".bd-steps li")).toHaveCount(4);
  await expect(box.locator('[data-step="print"]')).toHaveClass("bd-on");
  await expect(box).toHaveAttribute("aria-live", "polite");
  for (const href of await box.locator("a").evaluateAll((as) => as.map((a) => a.href))) {
    expect(new URL(href).hostname).toBe("127.0.0.1");
    expect((await page.request.get(href)).status(), href).toBe(200);
  }
});

test("chips ask for you, and change after an answer", async ({ page }) => {
  await openAsk(page);
  await page.getByRole("button", { name: "Rainy day ideas" }).click();
  await expect(page.locator(".bd-answer h3")).toHaveText("Rainy day ideas");
  await expect(page.locator(".bd-items li")).toHaveCount(4);
  await expect(page.locator(".bd-chips").getByText("Rainy day ideas")).toHaveCount(0);
  await expect(page.locator(".bd-chips button").first()).toBeVisible();
});

test("the link to a project opens that project's own page", async ({ page }) => {
  await openAsk(page);
  const links = await page.evaluate(() => CATALOGUE.filter((g) => g.crafts.length).flatMap((g) =>
    g.crafts.map((c) => [c.name, Buddy.ask(`build ${g.name} ${c.name}`).steps[3]])).map(([n, s]) => [n, s.name, s.href]));
  expect(links.length).toBeGreaterThan(20);
  for (const [want, name, href] of links) {
    expect(name).toBe(want);
    await page.goto("/" + href);
    await expect(page.getByText(want, { exact: true }).first(), href).toBeVisible();
  }
});

test("what is typed is shown as text, never as markup", async ({ page }) => {
  await openAsk(page, { "ll.buddy": JSON.stringify({ name: "<b>Zed</b>xyzxyz", body: "\"><img src=x>", colour: "red" }) });
  await expect(page.locator(".bd-ask label")).toHaveText("Ask <b>Zed</b>xy");
  await page.locator(".bd-ask input").fill("<img/src=x/onerror=window.__bad=1>shaeps");
  await page.keyboard.press("Enter");
  await expect(page.locator(".bd-answer h3")).toBeVisible();
  expect(await page.locator(".bd-ask img, .bd-ask b").count()).toBe(0);
  expect(await page.evaluate(() => window.__bad)).toBeUndefined();
});

test("fits a 320 px phone, with 44 px targets", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openAsk(page);
  expect((await page.locator(".bd-ask input").boundingBox()).width, "room to see what you type").toBeGreaterThan(180);
  for (const q of ["What can I print for animals?", "coding", "rainy day"]) {
    await page.locator(".bd-ask input").fill(q);
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const small = await page.locator(".bd-ask button, .bd-ask a").evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.textContent));
    expect(small).toEqual([]);
  }
});
