// Content-table integrity and question generation for Healthy Heroes.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { TABLES, allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "healthy-heroes");
  C = await page.evaluate((names) => Object.fromEntries([...names, "CLIPS_RECORDED", "TRAY", "SCRUB_SECONDS"].map((n) => [n, eval(n)])), TABLES);
});

const allClips = () => sharedAllClips(C);
const unique = (list) => expect(new Set(list).size).toBe(list.length);

test("routines: 3 to 5 known steps in order, each with words and a drawing", async ({ page }) => {
  expect(C.ROUTINES.map((r) => r.k)).toEqual(["hands", "teeth", "bed", "day"]);
  for (const r of C.ROUTINES) {
    expect(r.steps.length, r.k).toBeGreaterThanOrEqual(3);
    expect(r.steps.length, r.k).toBeLessThanOrEqual(5);
    unique(r.steps);
    for (const s of r.steps) expect(C.STEPS[s], s).toMatch(/^[A-Z].*\.$/);
  }
  expect(new Set(C.ROUTINES.flatMap((r) => r.steps))).toEqual(new Set(Object.keys(C.STEPS)));
  expect(await page.evaluate(() => Object.keys(STEPS).filter((s) => !/^<svg/.test(STEP_ART[s])))).toEqual([]);
});

test("handwashing follows Caring for Kids: wet, soap, scrub, rinse, dry, with a scrub of 15 to 20 seconds", () => {
  expect(C.ROUTINES[0].steps).toEqual(["wet", "soap", "scrub", "rinse", "dry"]);
  expect(C.SCRUB_SECONDS).toBe(20);
  expect(C.SCRUB.length).toBe(4);
});

test("teeth: spit, and rinse the brush, never the mouth (Canada.ca)", () => {
  expect(C.ROUTINES[1].steps).toEqual(["paste", "brush", "spit", "tidy"]);
  expect(Object.values(C.STEPS).join(" ")).not.toMatch(/rinse your (mouth|teeth)/i);
});

test("the plate keeps the proportions of Canada's food guide, and there is always enough to fill it", async ({ page }) => {
  const n = Object.fromEntries(C.PARTS.map((p) => [p.k, p.n]));
  expect(n.veg).toBe(n.grain + n.protein); // half
  expect(n.grain).toBe(n.protein); // a quarter each
  expect(n.water).toBe(1);
  unique(C.FOODS.map((f) => f.k));
  for (const p of C.PARTS) {
    expect(C.TRAY[p.k], p.k).toBeGreaterThanOrEqual(p.n);
    expect(C.FOODS.filter((f) => f.part === p.k).length, p.k).toBeGreaterThanOrEqual(C.TRAY[p.k]);
  }
  for (const f of C.FOODS) expect(C.PARTS.map((p) => p.k), f.k).toContain(f.part);
  expect(await page.evaluate(() => FOODS.filter((f) => !FOOD_BODY[f.k]).map((f) => f.k))).toEqual([]);
  expect(await page.evaluate(() => PARTS.filter((p) => SPOTS[p.k].length !== p.n).map((p) => p.k))).toEqual([]);
});

test("no food is called good or bad, and nothing is said about weight, size or diets", () => {
  const words = [...Object.values(C.PHRASES), ...C.PARTS.map((p) => p.say), ...C.FOODS.map((f) => f.name), ...C.PRAISE].join(" ").replace(/Good job/g, "");
  expect(words).not.toMatch(/\b(good|bad|junk|treat|healthy food|unhealthy|fat|thin|weight|diet|calorie|sugar)\b/i);
});

test("gear: every activity has one answer, at least two others that don't fit, and drawings", async ({ page }) => {
  unique(C.GEAR.map((g) => g.k));
  unique(C.PLAYS.map((p) => p.k));
  const keys = C.GEAR.map((g) => g.k);
  for (const p of C.PLAYS) {
    expect(keys, p.k).toContain(p.gear);
    expect(p.not, p.k).not.toContain(p.gear);
    for (const n of p.not) expect(keys, p.k).toContain(n);
    expect(keys.length - 1 - p.not.length, p.k).toBeGreaterThanOrEqual(2);
  }
  expect(new Set(C.PLAYS.map((p) => p.gear))).toEqual(new Set(keys));
  // the picture changes once the child has the gear on
  expect(await page.evaluate(() => PLAYS.filter((p) => !GEAR_ART[p.gear] || playScene(p.k, false) === playScene(p.k, true)).map((p) => p.k))).toEqual([]);
});

test("helmets follow Parachute's chart: bicycle helmet on wheels, hockey helmet on ice, ski helmet on sleds, never two helmets offered", () => {
  const by = Object.fromEntries(C.PLAYS.map((p) => [p.k, p]));
  for (const k of ["bike", "scooter"]) { expect(by[k].gear).toBe("bike"); expect(by[k].not).toContain("hockey"); }
  expect(by.skate.gear).toBe("hockey");
  expect(by.sled.gear).toBe("ski"); // Parachute puts ski and snowboard helmets first for sledding
  for (const k of ["bike", "scooter", "skate", "sled"]) for (const h of ["bike", "hockey", "ski"]) if (by[k].gear !== h) expect(by[k].not, k).toContain(h);
  for (const g of C.GEAR.filter((x) => /helmet/.test(x.name))) expect(g.why, "no helmet stops every injury").toContain("helps protect");
});

test("five praise lines, one per p-<i> clip; a lean clip list with no repeats", () => {
  expect(C.PRAISE.length).toBe(5);
  unique(allClips());
  expect(allClips().length).toBeLessThan(100);
});

test("every clip has text for the device voices", async ({ page }) => {
  expect(await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips())).toEqual([]);
  expect(await page.evaluate(() => ["r-hands", "s-wet", "f-roti", "g-veg", "w-life", "scrub-0", "next"].map(clipText))).toEqual([
    "Wash your hands!", "Wet your hands.", "whole grain roti", "Vegetables and fruits go in the big half.", "a life jacket",
    "Scrub, scrub, scrub! Fronts and backs!", "What comes next?"]);
});

test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("healthy-heroes", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("generated questions are always answerable, for every type", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (let i = 0; i < 600; i++) {
      const q = makeQuestion(TYPES[i % 3]);
      if (q.type === "ready") {
        if (q.cards.slice().sort().join() !== routineOf(q).steps.slice().sort().join()) out.push("ready: cards");
      } else if (q.type === "plate") {
        if (new Set(q.tray).size !== 8) out.push(`plate: ${q.tray.length} foods`);
        for (const p of PARTS) if (q.tray.filter((f) => foodOf(f).part === p.k).length !== TRAY[p.k]) out.push(`plate: ${p.k}`);
      } else {
        const p = playOf(q);
        if (new Set(q.choices).size !== 3) out.push("gear: 3 different choices");
        if (q.choices[answerOf(q)] !== p.gear) out.push("gear: answer");
        if (q.choices.some((g) => p.not.includes(g))) out.push(`${p.k}: offers gear that would also do`);
      }
    }
    return [...new Set(out)];
  });
  expect(problems).toEqual([]);
});

test("All mixes the three games; nothing comes back until every routine and activity has been used", async ({ page }) => {
  const r = await page.evaluate(() => {
    mode = "all"; roundSize = 5; newGame();
    const all = deck.map((q) => q.type);
    mode = "ready"; roundSize = 3; newGame();
    const ready = deck.map((q) => q.routine);
    mode = "gear"; roundSize = 5; newGame();
    return { all, ready, gear: deck.map((q) => q.play) };
  });
  expect(new Set(r.all)).toEqual(new Set(["ready", "plate", "gear"]));
  unique(r.ready);
  unique(r.gear);
});
