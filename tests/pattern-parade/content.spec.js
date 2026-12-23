// Content-table integrity and question generation for Pattern Parade.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { TABLES, allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "pattern-parade");
  C = await page.evaluate((names) => Object.fromEntries([...names, "CORES", "LEVELS", "CLASH", "LENGTH", "CHOICES", "CLIPS_RECORDED"].map((n) => [n, eval(n)])), TABLES);
});

const allClips = () => sharedAllClips(C);

test("colours, shapes and sounds have unique lowercase keys, a name and a picture", () => {
  const all = [...C.COLOURS, ...C.SHAPES, ...C.SOUNDS];
  const keys = all.map((t) => t.k);
  expect(new Set(keys).size, "keys are unique across the three tables").toBe(keys.length);
  for (const t of all) {
    expect(t.k, JSON.stringify(t)).toMatch(/^[a-z]+$/);
    expect(t.say, t.k).toBe(t.k); // the spoken name is the key ("red", "circle", "clap")
  }
  for (const t of C.COLOURS) expect(t.c, t.k).toMatch(/^#[0-9a-f]{6}$/);
  for (const t of C.SHAPES) expect(t.svg, t.k).toMatch(/^<(circle|rect|polygon|path) /);
  for (const t of C.SOUNDS) expect(t.e, t.k).toBeTruthy();
  // Every skin can show a 3-part core, and the choices are never fewer than CHOICES.
  expect(C.CHOICES).toBe(3);
  for (const t of [C.COLOURS, C.SHAPES, C.SOUNDS]) expect(t.length).toBeGreaterThanOrEqual(3);
});

test("clashing colours name real colours (never shown in one pattern)", () => {
  for (const pair of C.CLASH) for (const k of pair) expect(C.COLOURS.map((c) => c.k)).toContain(k);
});

test("cores are A-first letter patterns, Easy has the simplest", () => {
  expect(C.LENGTH).toBe(6);
  for (const k of C.CORES) {
    const core = { k };
    expect(core.k).toMatch(/^A[AB][ABC]?$/);
    // letters appear in order: B only after A, C only after B
    const seen = [];
    for (const ch of core.k) if (!seen.includes(ch)) seen.push(ch);
    expect(seen.join("")).toBe("ABC".slice(0, seen.length));
    expect(new Set(core.k).size, core.k).toBeGreaterThanOrEqual(2);
    expect(C.LENGTH % core.k.length, `${core.k} repeats whole in ${C.LENGTH}`).toBe(0);
  }
  expect(C.LEVELS.easy.cores).toEqual(["AB", "AAB"]);
  expect(C.LEVELS.medium.cores).toEqual(["AB", "AAB", "ABB", "ABC"]);
  expect(C.LEVELS.hard.cores).toEqual(C.CORES);
});

test("five praise lines, one per p-<i> clip", () => {
  expect(C.PRAISE.length).toBe(5);
});

test("every clip has text for the device voices", async ({ page }) => {
  const empty = await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips());
  expect(empty).toEqual([]);
  expect(await page.evaluate(() => [clipText("item-red"), clipText("item-clap"), clipText("what-next"), clipText("p-0")]))
    .toEqual(["red", "clap", "What comes next?", C_P0()]);
  function C_P0() { return C.PRAISE[0]; }
});

// Recorded clips are the product; until both voices are recorded the built-in voices use the device
// voice. CLIPS_RECORDED must say which: true needs every clip, and a full set means flip it to true.
test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("pattern-parade", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("generated questions are always answerable, for every game and level", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    const clash = (ks) => CLASH.some(([a, b]) => ks.includes(a) && ks.includes(b));
    for (const m of ["next", "missing", "sounds", "core", "mix"]) {
      for (const lv of ["easy", "medium"]) {
        mode = m; level = lv;
        const types = new Set(), cores = new Set(), skins = new Set(), gaps = new Set();
        const d = makeDeck(60);
        d.forEach((q) => {
          const tag = `${m}/${lv} ${q.type} ${q.core} ${q.skin}`;
          types.add(q.type); cores.add(q.core); skins.add(q.skin);
          if (m !== "mix" && q.type !== m) out.push(`${tag}: wrong type`);
          if (!CORES.includes(q.core)) out.push(`${tag}: unknown core`);
          else if (!LEVELS[lv].cores.includes(q.core)) out.push(`${tag}: Medium core in Easy`);
          if (q.seq.length !== LENGTH) out.push(`${tag}: length ${q.seq.length}`);
          q.seq.forEach((it, i) => { if (it !== q.items["ABC".indexOf(q.core[i % q.core.length])]) out.push(`${tag}: seq ${i}`); });
          if (new Set(q.items).size !== q.items.length) out.push(`${tag}: repeated item`);
          if (q.items.length !== new Set(q.core).size) out.push(`${tag}: ${q.items.length} items`);
          const pool = SKINS[q.skin];
          if (!pool || q.items.some((it) => !pool.includes(it))) out.push(`${tag}: item not in its skin`);
          if (q.skin === "colour" && clash(q.items.map((it) => it.k))) out.push(`${tag}: clashing colours`);
          if (q.type === "sounds") {
            if (q.skin === "sound") out.push(`${tag}: sounds made from sounds`);
            if (q.sounds.length !== q.items.length || q.sounds.some((s) => !SOUNDS.includes(s))) out.push(`${tag}: sounds`);
            if (new Set(q.sounds).size !== q.sounds.length) out.push(`${tag}: repeated sound`);
            if (q.given !== q.core.length) out.push(`${tag}: given ${q.given}`);
            q.soundSeq.forEach((s, i) => { if (s !== q.sounds[q.items.indexOf(q.seq[i])]) out.push(`${tag}: soundSeq ${i}`); });
            if (q.choices.length !== q.sounds.length || q.sounds.some((s) => !q.choices.includes(s))) out.push(`${tag}: choices`);
          } else if (q.type === "core") {
            if (q.gap !== -1) out.push(`${tag}: a gap`);
            if (q.answer.k !== q.core || q.choices.length !== CHOICES || new Set(q.choices.map((c) => c.k)).size !== CHOICES) out.push(`${tag}: choices`);
            // only the answer, laid end to end, makes the row, wherever it starts; no answer is another cut of the same pattern
            const fits = (part) => {
              const n = part.length, row = q.seq;
              for (let off = 0; off < n; off++) if (row.every((it, i) => it === part[(i + off) % n])) return true;
              return false;
            };
            for (const c of q.choices) if (fits(c.items) !== (c === q.answer)) out.push(`${tag}: ${c.k} ${fits(c.items) ? "fits too" : "doesn't fit"}`);
          } else {
            gaps.add(q.gap);
            if (q.type === "next" && q.gap !== LENGTH - 1) out.push(`${tag}: next gap ${q.gap}`);
            if (q.type === "missing" && !(q.gap >= 0 && q.gap < LENGTH - 1)) out.push(`${tag}: missing gap ${q.gap}`);
            if (q.answer !== q.seq[q.gap]) out.push(`${tag}: answer`);
            if (q.choices.length !== CHOICES) out.push(`${tag}: ${q.choices.length} choices`);
            if (new Set(q.choices).size !== q.choices.length) out.push(`${tag}: duplicate choices`);
            if (q.items.some((it) => !q.choices.includes(it))) out.push(`${tag}: a pattern item is not a choice`);
            if (q.choices.some((c) => !pool.includes(c))) out.push(`${tag}: choice from another skin`);
            if (q.skin === "colour" && clash(q.choices.map((it) => it.k))) out.push(`${tag}: clashing colour choices`);
          }
        });
        if (m === "mix" && types.size !== 4) out.push(`mix/${lv}: only ${[...types]}`);
        if (m !== "sounds" && skins.size !== 3) out.push(`${m}/${lv}: skins ${[...skins]}`);
        if (lv === "medium" && !(cores.has("ABB") && cores.has("ABC"))) out.push(`${m}/medium: cores ${[...cores]}`);
        if (m === "missing" && !gaps.has(0)) out.push(`missing/${lv}: the gap is never at the start`);
      }
    }
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});

test("a mixed round takes turns between the four games", async ({ page }) => {
  const types = await page.evaluate(() => { mode = "mix"; return makeDeck(8).map((q) => q.type); });
  expect(types.slice(0, 4).sort()).toEqual(["core", "missing", "next", "sounds"]);
  expect(types.slice(4, 8).sort()).toEqual(["core", "missing", "next", "sounds"]);
});

test("shown prompts and names are short and grammatical", async ({ page }) => {
  const lines = await page.evaluate(() => {
    const out = [];
    for (const type of ["next", "missing", "sounds", "core"]) {
      deck = [buildQuestion({ type, core: "AB", skin: "colour", keys: ["red", "blue"], gap: 2 })];
      states = [freshState()];
      index = 0;
      renderQuestion();
      out.push(document.getElementById("prompt").textContent);
    }
    return out;
  });
  expect(lines).toEqual(["What comes next?", "What's missing?", "Make it with sounds!", "Find the part that repeats!"]);
});
