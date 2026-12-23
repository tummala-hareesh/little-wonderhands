// Content-table integrity, wording, safety and question generation for Feeling Friends.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { openApp, missingClips, APPS } = require("../helpers");
const { allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "feeling-friends");
  C = await page.evaluate(() => ({
    FEELINGS, FRIENDS, SCENES, PAIRS, ACTS, MOMENTS, PRAISE, PHRASES, DEVICE_PHRASES, CALM, BEAT, CLIPS_RECORDED,
    drawn: { looks: Object.keys(LOOKS), scenes: Object.keys(DRAW_SCENE), pairs: Object.keys(DRAW_PAIR), moments: Object.keys(DRAW_MOMENT), acts: Object.keys(DRAW_ACT) },
  }));
});

/** Every clip name the game can play, derived from the content tables (shared with tools/voices). */
const allClips = () => sharedAllClips(C);
const unique = (table) => expect(new Set(table.map((x) => x.k)).size).toBe(table.length);

test("eight feelings, and two more at the Big level; each is drawn and has a friend", () => {
  expect(C.FEELINGS.filter((f) => !f.big).map((f) => f.k)).toEqual(["happy", "sad", "mad", "scared", "proud", "surprised", "shy", "calm"]);
  expect(C.FEELINGS.filter((f) => f.big).map((f) => f.k)).toEqual(["frustrated", "leftout"]);
  for (const f of C.FEELINGS) {
    expect(C.drawn.looks).toContain(f.k);
    expect(Object.keys(C.FRIENDS)).toContain(f.who);
    expect(f.a, f.k).toMatch(new RegExp(`^Maybe ${f.say}\\.`)); // nobody can know for sure how someone feels
  }
});

test("stories: a known friend, a picture, and enough faces that clearly don't fit", () => {
  unique(C.SCENES);
  expect(C.drawn.scenes.sort()).toEqual(C.SCENES.map((s) => s.k).sort());
  const little = C.FEELINGS.filter((f) => !f.big).map((f) => f.k), all = C.FEELINGS.map((f) => f.k);
  for (const s of C.SCENES) {
    expect(Object.keys(C.FRIENDS)).toContain(s.who);
    expect(all).toContain(s.f);
    for (const k of s.also) expect(all, `${s.k}: ${k}`).toContain(k);
    expect(s.also, s.k).not.toContain(s.f);
    expect(all.filter((k) => k !== s.f && !s.also.includes(k)).length, `${s.k}, Big`).toBeGreaterThanOrEqual(3);
    if (!s.big) {
      expect(little).toContain(s.f);
      expect(little.filter((k) => k !== s.f && !s.also.includes(k)).length, `${s.k}, Easy`).toBeGreaterThanOrEqual(2);
    }
  }
  for (const k of all) expect(C.SCENES.some((s) => s.f === k), `a story for ${k}`).toBe(true);
  expect(C.SCENES.filter((s) => s.pal).length).toBeGreaterThanOrEqual(2); // the same thing, two feelings (D20.3)
});

test("moments: one or two kind ways, at least one other choice, all drawn", () => {
  unique(C.MOMENTS); unique(C.ACTS);
  expect(C.drawn.moments.sort()).toEqual(C.MOMENTS.map((m) => m.k).sort());
  expect(C.drawn.acts.sort()).toEqual(C.ACTS.map((a) => a.k).sort());
  const kind = (k) => C.ACTS.find((a) => a.k === k).ok === true;
  for (const m of C.MOMENTS) {
    expect(m.ok.length === 1 || m.ok.length === 2, m.k).toBe(true);
    expect(m.ok.every(kind), m.k).toBe(true);
    expect(m.no.some(kind), m.k).toBe(false);
    expect(m.no.length).toBeGreaterThanOrEqual(2);
    expect(m.say, m.k).toMatch(/(What could |What is fair)[^?]*\?$/);
  }
  const used = new Set(C.MOMENTS.flatMap((m) => [...m.ok, ...m.no]));
  expect(C.ACTS.filter((a) => !used.has(a.k)).map((a) => a.k)).toEqual([]);
});

test("two feelings: two friends or one, clear answers, everything drawn", () => {
  unique(C.PAIRS);
  expect(C.drawn.pairs.sort()).toEqual(C.PAIRS.map((p) => p.k).sort());
  const all = C.FEELINGS.map((f) => f.k);
  for (const p of C.PAIRS) {
    expect([1, 2], p.k).toContain(p.who.length);
    for (const w of p.who) { expect(Object.keys(C.FRIENDS)).toContain(w); expect(p.say, p.k).toContain(C.FRIENDS[w].say); }
    expect(new Set([...p.f, ...p.also]).size, p.k).toBe(2 + p.also.length);
    for (const k of [...p.f, ...p.also]) expect(all).toContain(k);
    expect(all.length - 2 - p.also.length, p.k).toBeGreaterThanOrEqual(2); // two more faces to offer
  }
});

test("the words to say are taught", () => {
  const said = C.ACTS.filter((a) => a.ok).map((a) => a.say).join(" ");
  for (const w of ["Can I have a turn next?", "Stop, please.", "Want to play?", "I'm sorry.", "Thank you!"]) expect(said).toContain(w);
});

// The wording follows Kids Help Phone's tip sheet for kids ("Telling someone you trust is a way to stay safe",
// "It sometimes takes a few tries before you find someone who knows how to help") and KidsHealth ("keep telling until
// an adult listens and helps"), read 2026-12-22:
// https://kidshelpphone.ca/wp-content/uploads/KHP-What-you-need-to-know-Bullying-KIDS_2019.pdf
// https://www.nemours.org/kidshealth/parents/articles/child-abuse.html
test("child safety: one general message, never blame, never secrets or strangers, no stored answers", async ({ page }) => {
  expect(C.PHRASES.safe).toBe("If something makes you feel worried or unsafe, tell a grown-up you trust. Keep telling until someone helps.");
  // where a friend needs a grown-up, the other choices are only silly: staying quiet is never shown as a mistake
  for (const k of ["worried", "busy"]) expect(C.MOMENTS.find((m) => m.k === k).no.sort(), k).toEqual(["moo", "sock"]);
  const lines = await page.evaluate((names) => names.map((n) => clipText(n)), allClips());
  for (const t of lines) {
    expect(t).not.toMatch(/\bwrong\b|\bbad\b|\bfail|\bnaughty\b|\bfault\b|\bsecret|\bstranger|\btouch|\bhurt you\b|\bshould(n't)?\b/i);
    expect(t).not.toMatch(/don't (be|feel) (sad|mad|scared|shy)/i);
  }
});

test("a wheelchair, glasses and hearing aids are drawn, and are never what a story is about", async ({ page }) => {
  const F = Object.values(C.FRIENDS);
  expect([F.filter((f) => f.wheelchair).length, F.filter((f) => f.glasses).length, F.filter((f) => f.hearingAids).length]).toEqual([1, 1, 1]);
  const lines = await page.evaluate((names) => names.map((n) => clipText(n)), allClips());
  for (const t of lines) expect(t).not.toMatch(/wheel|chair|glasses|hearing|deaf|blind|disab/i);
});

test("How are you today? answers every feeling kindly; hard feelings are okay and lead to someone they trust", () => {
  for (const f of C.FEELINGS) expect(f.today, f.k).toMatch(new RegExp(`^You feel ${f.say}[.!]`));
  for (const k of ["sad", "mad", "scared", "shy", "frustrated"]) expect(C.FEELINGS.find((f) => f.k === k).today, k).toContain("That's okay.");
  for (const f of C.FEELINGS) if (!["happy", "scared"].includes(f.k)) expect(f.today, f.k).toMatch(/someone you trust/i); // "scared" is followed by PHRASES.safe
});

test("calm corner: three slow breaths of 4 s in and 4 s out, squeeze and let go, count to five", () => {
  expect(C.BEAT).toBe(1000);
  expect(C.CALM.map((c) => c.k)).toEqual(["breathe", "squeeze", "count"]);
  expect(C.CALM[0].steps.map((s) => [s.c, s.beats])).toEqual([["in", 4], ["out", 4], ["in", 4], ["out", 4], ["in", 4], ["out", 4]]);
  expect(C.CALM[1].steps.map((s) => s.c)).toEqual(["hands", "let-go", "shoulders", "let-go"]);
  expect(C.CALM[2].steps.map((s) => s.n)).toEqual([1, 2, 3, 4, 5]);
});

test("every clip has text for the device voices", async ({ page }) => {
  expect(await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips())).toEqual([]);
  expect(await page.evaluate(() => [clipText("s-tower"), clipText("f-leftout")])).toEqual(["Beaver's tall tower fell down. How might Beaver feel?", "Left out."]);
  expect(C.PRAISE.length).toBe(5);
});

// true needs every clip in both voices, and a full set means flip it to true.
test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("feeling-friends", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("calm corner clips are shorter than their step, so no word is cut off", () => {
  test.skip(!C.CLIPS_RECORDED, "needs the recorded clips");
  for (const dir of ["audio", "audio-m"]) for (const s of C.CALM.flatMap((c) => c.steps)) {
    const bytes = fs.statSync(path.join(APPS, "feeling-friends", dir, `${s.c}.wav`)).size - 44;
    expect(bytes / 2 / 22050, `${dir}/${s.c}`).toBeLessThan(s.beats); // 16-bit mono, 22050 Hz
  }
});

test("rounds: right size, no story twice, only clear choices, every clip known", async ({ page }) => {
  const problems = await page.evaluate((known) => {
    const out = new Set(), clips = new Set(known);
    for (const lv of ["easy", "medium", "hard"]) for (const m of lv === "hard" ? ["feel", "help", "all", "two"] : ["feel", "help", "all"]) for (const size of [4, 6, 8]) for (let r = 0; r < 40; r++) {
      mode = m; level = lv;
      const d = makeDeck(size), at = `${lv}/${m}/${size}`;
      if (d.length !== size) out.add(`${at}: ${d.length} questions`);
      if (new Set(d.map((q) => q.type + q.k)).size !== size) out.add(`${at}: a story twice`);
      if (m === "all" && lv !== "hard" && d.filter((q) => q.type === "feel").length !== size / 2) out.add(`${at}: not even`);
      for (const q of d) {
        const s = storyOf(q);
        if (m !== "all" && q.type !== m) out.add(`${at}: got ${q.type}`);
        if (lv === "easy" && s.big) out.add(`${at}: ${q.k} is for Medium`);
        if (new Set(q.items).size !== q.items.length) out.add(`${q.k}: a choice twice`);
        if (q.items.length !== (q.type === "two" || q.type === "feel" && lv !== "easy" ? 4 : 3)) out.add(`${q.k}: ${q.items.length} choices`);
        if (q.type === "feel") {
          if (q.ok.length !== 1 || q.items[q.ok[0]] !== s.f) out.add(`${q.k}: bad answer`);
          if (q.items.some((k) => s.also.includes(k))) out.add(`${q.k}: an unclear choice`);
          if (lv === "easy" && q.items.some((k) => feelingOf(k).big)) out.add(`${q.k}: a Medium feeling`);
        } else if (q.type === "two") {
          if (q.ok.map((i) => q.items[i]).join() !== s.f.join() || q.items.some((k) => s.also.includes(k))) out.add(`${q.k}: bad answers ${q.items}`);
        } else if (!q.ok.length || q.items.some((k, i) => q.ok.includes(i) !== s.ok.includes(k))) out.add(`${q.k}: bad answers`);
        const st = freshState();
        for (const c of [...promptClips(q, st), ...answerClips(q, st), ...answerClips(q, { ...st, chosen: q.ok[0] })]) if (!clips.has(c)) out.add(`clip ${c}`);
      }
    }
    mode = "all"; level = "easy";
    return [...out];
  }, allClips());
  expect(problems).toEqual([]);
});
