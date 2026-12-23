// Content-table integrity, the made music and the activity generator for Move Makers.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { openApp, missingClips, APPS } = require("../helpers");
const { TABLES, allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "move-makers");
  C = await page.evaluate((names) => Object.fromEntries([...names, "EXTRA_MOVES", "KIDS", "TUNES", "SOUND_ART", "CLIPS_RECORDED"].map((n) => [n, eval(n)])), TABLES);
});

const allClips = () => sharedAllClips(C);

test("every move has an animal, words, a tune, and poses to stand AND to sit", async ({ page }) => {
  const animals = await page.evaluate(() => Object.keys(ANIMALS));
  expect(new Set(C.MOVES.map((m) => m.k)).size).toBe(C.MOVES.length);
  expect(new Set(C.MOVES.map((m) => m.who)).size).toBe(C.MOVES.length);
  expect(C.MOVES.filter((m) => !m.big)).toHaveLength(5);
  for (const m of C.MOVES) {
    expect(m.k).toMatch(/^[a-z]+$/);
    expect(animals, m.k).toContain(m.who);
    for (const f of ["call", "say", "how", "like"]) expect(m[f], `${m.k}.${f}`).toMatch(/^[A-Z].*!$/);
    expect(m.say, m.k).toContain(m.who);
    expect(m.how, `${m.k} is offered sitting too`).toMatch(/\bsit\b|\bsitting\b|\bin your seat\b/);
    expect(C.TUNES[m.k], `${m.k} has a tune`).toBeTruthy();
    expect(m.bpm, `${m.k} is slow enough for a preschooler`).toBeLessThanOrEqual(90);
  }
  for (const [k, m] of [...C.MOVES.map((m) => [m.k, m]), ...Object.entries(C.EXTRA_MOVES)]) {
    for (const how of ["stand", "sit"]) {
      expect(m[how].length, `${k} ${how}`).toBeGreaterThan(0);
      expect(m[how].some((p) => !p.rest), `${k} ${how} has a still pose`).toBe(true);
      expect(m[how][m.show], `${k} ${how} pose to show`).toBeTruthy();
    }
    // nothing changes faster than 3 times a second
    if (m.bpm) expect((m.step * 60) / m.bpm, k).toBeGreaterThan(1 / 3);
  }
});

test("nothing asks for jumping, spinning or climbing on things", async ({ page }) => {
  const said = await page.evaluate((ns) => ns.map(clipText).join(" "), allClips());
  expect(said).not.toMatch(/jump|spin|twirl|leap|hop|climb (on|off|up)|chair|couch|bed/i);
  expect(said).toContain("Make some room!");
});

test("children who use a wheelchair, a chair and who stand are all in the cast", () => {
  expect(new Set(C.KIDS.map((k) => k.seat))).toEqual(new Set(["wheel", "chair"]));
  expect(new Set(C.KIDS.map((k) => k.hair)).size).toBe(C.KIDS.length);
});

test("listening questions: every answer has words, a picture, a tune and a move", async ({ page }) => {
  const ks = Object.values(C.HEAR).flatMap((h) => h.ks);
  expect(ks.slice().sort()).toEqual(C.SOUNDS.map((s) => s.k).sort());
  for (const h of Object.values(C.HEAR)) expect(h.ks).toHaveLength(3);
  for (const s of C.SOUNDS) {
    expect(s.is, s.k).toContain(s.say);
    expect(s.now, s.k).toMatch(/^Now you! /);
    expect(C.SOUND_ART[s.k], s.k).toContain("<");
    expect(C.TUNES[s.play.tune], s.k).toBeTruthy();
    expect(await page.evaluate((k) => !!moveOf(k), s.move), s.k).toBe(true);
  }
  const by = (k) => C.SOUNDS.find((s) => s.k === k).play;
  expect(by("fast").bpm).toBeGreaterThan(by("slow").bpm * 2.5);
  expect(by("loud").vol).toBeGreaterThan(by("quiet").vol * 4);
  expect(by("high").shift - by("low").shift).toBeGreaterThanOrEqual(24);
  expect(by("faster").bpmEnd).toBeGreaterThan(by("faster").bpm * 2);
  expect(by("louder").volEnd).toBeGreaterThan(by("louder").vol * 4);
  const climb = C.TUNES[by("higher").tune].lead.map((n) => n[1]);
  expect(climb[climb.length - 1] - climb[0]).toBeGreaterThanOrEqual(24);
});

test("tunes are in order, inside their length, and all different", () => {
  for (const [k, t] of Object.entries(C.TUNES)) {
    const beats = t.lead.map((n) => n[0]);
    expect(beats, k).toEqual(beats.slice().sort((a, b) => a - b));
    for (const b of [...beats, ...t.bass.map((n) => n[0]), ...t.drum, ...t.shake]) expect(b, k).toBeLessThan(t.len);
    for (const [, n] of [...t.lead, ...t.bass]) { expect(n, k).toBeGreaterThanOrEqual(43); expect(n, k).toBeLessThanOrEqual(90); }
  }
  const leads = Object.values(C.TUNES).map((t) => JSON.stringify(t.lead));
  expect(new Set(leads).size).toBe(leads.length);
});

// Render the real notes to samples and measure them: loud stays well below full scale, and quiet is truly quieter.
test("the music is at a safe volume, and loud / quiet really differ", async ({ page, isMobile }) => {
  test.skip(isMobile, "the same maths on every device; run once");
  test.slow();
  const level = await page.evaluate(async () => {
    const out = {};
    const all = [...SOUNDS.map((s) => [s.k, s.play]), ...MOVES.map((m) => [m.k, { tune: m.k, beats: 8, bpm: m.bpm }]),
      ["party", { tune: "party", beats: 16, bpm: 108 }], ["sunny", { tune: "sunny", beats: 16, bpm: 108 }]];
    for (const [k, o] of all) {
      const ctx = new OfflineAudioContext(1, 22050 * 12, 22050);
      writeTune(ctx, ctx.destination, o, 0);
      const d = (await ctx.startRendering()).getChannelData(0);
      let peak = 0, sum = 0;
      for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
      out[k] = { peak, rms: Math.sqrt(sum / d.length) };
    }
    return out;
  });
  for (const [k, v] of Object.entries(level)) {
    expect(v.peak, `${k} peak`).toBeLessThan(0.75);
    expect(v.peak, `${k} can be heard`).toBeGreaterThan(0.04);
  }
  for (const m of [...C.MOVES.map((x) => x.k), "party", "sunny"]) expect(level[m].peak, m).toBeLessThan(0.5);
  expect(level.loud.rms).toBeGreaterThan(level.quiet.rms * 4);
  console.log(Object.entries(level).map(([k, v]) => `${k} ${v.peak.toFixed(2)}`).join(", "));
});

test("no camera, microphone, motion sensor or location anywhere in the game", () => {
  const s = fs.readFileSync(path.join(APPS, "move-makers", "index.html"), "utf8");
  expect(s).not.toMatch(/getUserMedia|mediaDevices|devicemotion|deviceorientation|Accelerometer|Gyroscope|geolocation|fetch\(|XMLHttpRequest|sendBeacon/i);
});

test("every clip has text for the device voices", async ({ page }) => {
  const empty = await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips());
  expect(empty).toEqual([]);
  expect(await page.evaluate(() => ["say-stomp", "call-curl", "is-fast", "q-loud", "qb-pitch", "p-0", "and-freeze", "freeze-how"].map(clipText))).toEqual(
    ["Stomp like a bear!", "Curl up!", "This one is fast!", "Is it loud, or quiet?", "Is it high, low, or climbing higher?", C.PRAISE[0], C.PHRASES["and-freeze"], C.PHRASES["freeze-how"]]);
  expect(C.PRAISE).toHaveLength(5);
});

test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("move-makers", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("generated activities are always playable, for every game and level", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (const m of ["move", "listen", "freeze", "dance", "mix"]) for (const lv of ["easy", "medium"]) {
      mode = m; level = lv;
      const lens = new Set(), answers = new Set(), moves = new Set();
      makeDeck(60).forEach((q, i) => {
        const tag = `${m}/${lv} ${q.type}`, small = MOVES.filter((x) => !x.big).map((x) => x.k);
        if (q.type !== (m === "mix" ? LEVELS[lv].all[i % 4] : m)) out.push(`${tag}: type`);
        if (q.kids.length !== 2 || q.kids[0] === q.kids[1] || q.kids.some((k) => !KIDS[k])) out.push(`${tag}: kids`);
        if (q.type === "move") { moves.add(q.k); if (lv === "easy" && !small.includes(q.k)) out.push(`${tag}: Medium move ${q.k}`); }
        if (q.type === "listen") {
          answers.add(q.answer);
          if (!q.choices.includes(q.answer) || new Set(q.choices).size !== (lv === "medium" ? 3 : 2)) out.push(`${tag}: choices`);
          if (q.choices.some((k) => !HEAR[q.about].ks.includes(k))) out.push(`${tag}: choice from another question`);
        }
        if (q.type === "freeze") {
          if (q.stops.length !== (lv === "medium" ? 4 : 3) || q.likes.length !== q.stops.length) out.push(`${tag}: stops`);
          q.stops.forEach((b) => { lens.add(b); if (b < 8 || b > 16) out.push(`${tag}: ${b} beats`); });
        }
        if (q.type === "dance" && (q.size !== (lv === "medium" ? 4 : 3) || q.tray.length !== (lv === "medium" ? 7 : 5))) out.push(`${tag}: size`);
      });
      if (m === "freeze" && lens.size < 5) out.push("freeze: the music always stops at the same time");
      if (m === "listen" && answers.size !== (lv === "medium" ? 9 : 6)) out.push(`listen/${lv}: answers ${[...answers]}`);
      if (m === "move" && moves.size !== (lv === "medium" ? 7 : 5)) out.push(`move/${lv}: moves ${[...moves]}`);
    }
    return [...new Set(out)];
  });
  expect(problems).toEqual([]);
});
