// Content-table integrity, wording, letter strokes and question generation for Letter Friends.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { openApp, missingClips, APPS } = require("../helpers");
const { allClips: sharedAllClips, SOUND_FROM } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "letter-friends");
  C = await page.evaluate(() => ({ LETTERS, LETTER_SAY, STROKES, SOUNDS, WORDS, ENDS, END_WORDS, PRAISE, PHRASES, DEVICE_PHRASES, CLIPS_RECORDED }));
});

/** Every clip name the game can play, derived from the content tables (shared with tools/voices). */
const allClips = () => sharedAllClips(C);

test("26 letters, each with strokes for its big and its little form", () => {
  expect(C.LETTERS.join("")).toBe("abcdefghijklmnopqrstuvwxyz");
  expect(Object.keys(C.STROKES).sort()).toEqual([...C.LETTERS.map((l) => l.toUpperCase()), ...C.LETTERS].sort());
});

test("strokes stay between the printing lines and start where a pencil starts (Printing Like a Pro!)", async ({ page }) => {
  const s = await page.evaluate(() => Object.fromEntries(Object.entries(STROKES).map(([ch, ds]) => [ch, ds.map((d) => {
    const p = pointsOf(d), ys = p.map((a) => a[1]), xs = p.map((a) => a[0]);
    return { len: p.length, x: p[0][0], y: p[0][1], x1: p.at(-1)[0], y1: p.at(-1)[1], x2: p[Math.min(8, p.length - 1)][0], y2: p[Math.min(8, p.length - 1)][1],
      top: Math.min(...ys), low: Math.max(...ys), left: Math.min(...xs), right: Math.max(...xs) };
  })])));
  const tall = "bdfhklt", tails = "gjpqy";
  for (const [ch, st] of Object.entries(s)) {
    const top = Math.min(...st.map((x) => x.top)), low = Math.max(...st.map((x) => x.low));
    const big = ch !== ch.toLowerCase();
    expect(Math.abs(top - (big || tall.includes(ch) ? 10 : "ij".includes(ch) ? 30 : 50)), `${ch} top ${top}`).toBeLessThan(2.5);
    expect(Math.abs(low - (!big && tails.includes(ch) ? 130 : 90)), `${ch} bottom ${low}`).toBeLessThan(2.5);
    for (const x of st) { expect(x.left, ch).toBeGreaterThanOrEqual(8); expect(x.right, ch).toBeLessThanOrEqual(92); }
    // nothing starts at the bottom and goes up; crossing strokes go left to right
    const f = st[0];
    expect(f.y, `${ch} starts high`).toBeLessThan(big ? 30 : 75);
    for (const x of st) if (Math.abs(x.y - x.y1) < 0.5 && x.low - x.top < 0.5 && x.len > 3) expect(x.x1, `${ch} goes across to the right`).toBeGreaterThan(x.x);
  }
  // round letters go around to the left, from the upper right
  for (const ch of "COQGSacdgoqs") { expect(s[ch][0].x2, `${ch} goes left`).toBeLessThan(s[ch][0].x); expect(s[ch][0].y2, `${ch} goes up and over`).toBeLessThan(s[ch][0].y); }
  // straight-back letters go down first
  for (const ch of "BDEFHIJKLMNPRTUbhijklmnprtu") { expect(s[ch][0].y2, ch).toBeGreaterThan(s[ch][0].y); expect(Math.abs(s[ch][0].x2 - s[ch][0].x), ch).toBeLessThan(1); }
  // how many times the pencil touches down
  const count = Object.fromEntries(Object.entries(s).map(([ch, st]) => [ch, st.length]));
  const want = { A: 3, B: 2, C: 1, D: 2, E: 4, F: 3, G: 1, H: 3, I: 3, J: 2, K: 2, L: 1, M: 2, N: 2, O: 1, P: 2, Q: 2, R: 2, S: 1, T: 2, U: 1, V: 1, W: 1, X: 2, Y: 2, Z: 1,
    a: 1, b: 1, c: 1, d: 1, e: 1, f: 2, g: 1, h: 1, i: 2, j: 2, k: 2, l: 1, m: 1, n: 1, o: 1, p: 1, q: 1, r: 1, s: 1, t: 2, u: 1, v: 1, w: 1, x: 2, y: 2, z: 1 };
  expect(count).toEqual(want);
});

test("Z is zed; every letter name is one the voices read as a letter", async ({ page }) => {
  expect(C.LETTER_SAY).toEqual({ z: "Zed" });
  const t = await page.evaluate(() => LETTERS.map((l) => clipText(`l-${l}`)));
  expect(t.slice(0, 3)).toEqual(["A.", "B.", "C."]);
  expect(t[25]).toBe("Zed.");
});

test("first-sound pictures: every sound has one, and the word is spelled with its letter", () => {
  const keys = C.WORDS.map((w) => w.k);
  expect(new Set(keys).size).toBe(keys.length);
  for (const w of C.WORDS) {
    expect(w.k).toMatch(/^[a-z]+$/);
    expect(w.say[0], w.k).toBe(w.l);
    expect(C.SOUNDS[w.l], w.k).toBeTruthy();
    expect(w.say, `${w.k}: no digraph or blend that hides the first sound`).not.toMatch(/^(sh|ch|th|ph|wh|wr|kn|gn|gh|ge|gi|gy|[bdfgpt][rl]|s[ptkclmnw]|tw|qu)/);
    expect(w.e, w.k).not.toMatch(/[A-Za-z0-9]/);
    expect(/[\u{1FAB7}-\u{1FAFF}\u{1F9AC}-\u{1F9AF}\u{1F6DD}-\u{1F6DF}\u{1FAC3}-\u{1FAC5}\u{1FAD7}-\u{1FAD9}]/u.test(w.e), `${w.k}: too new an emoji`).toBe(false);
  }
  for (const l of Object.keys(C.SOUNDS)) expect(C.WORDS.some((w) => w.l === l), l).toBe(true);
  for (const l of "ckqxi") expect(C.SOUNDS[l], l).toBeUndefined();
});

test("last-sound pictures end with their letter, and clearly say it", () => {
  const all = [...C.WORDS, ...C.END_WORDS], keys = all.map((w) => w.k);
  expect(new Set(keys).size).toBe(keys.length);
  for (const w of C.END_WORDS) {
    expect(w.e, w.k).not.toMatch(/[A-Za-z0-9]/);
    expect(Object.values(C.ENDS).flat(), w.k).toContain(w.k);
  }
  const used = [];
  for (const [l, ks] of Object.entries(C.ENDS)) {
    expect(C.SOUNDS[l], l).toBeTruthy();
    expect(ks.length, l).toBeGreaterThanOrEqual(2);
    for (const k of ks) {
      const w = all.find((x) => x.k === k);
      expect(w, k).toBeTruthy();
      expect(w.say.replace(/ll$/, "l").at(-1), k).toBe(l);
      used.push(k);
    }
  }
  expect(new Set(used).size, "a picture ends one way").toBe(used.length);
});

const PEAK = 29203; // -1 dBFS, where tools/voices/make_clips.py puts every other clip
/** The 16-bit samples of a mono .wav: everything in its data chunk. */
function samples(file) {
  const b = fs.readFileSync(file), at = b.indexOf("data") + 8;
  return Array.from({ length: b.readUInt32LE(at - 4) / 2 }, (_, i) => b.readInt16LE(at + i * 2));
}
test("letter sounds are the hand recordings from Word Pictures, only louder, in both voices", () => {
  expect(Object.keys(SOUND_FROM).sort()).toEqual(Object.keys(C.SOUNDS).sort());
  for (const dir of ["audio", "audio-m"]) {
    for (const [l, ipa] of Object.entries(SOUND_FROM)) {
      const copy = samples(path.join(APPS, "letter-friends", dir, `s-${l}.wav`)), from = samples(path.join(APPS, "word-pictures", dir, `ipa-${ipa}.wav`));
      const peak = (a) => a.reduce((m, x) => Math.max(m, Math.abs(x)), 0), gain = PEAK / peak(from);
      expect(copy.length, `${dir}/s-${l}`).toBe(from.length);
      expect(peak(copy), `${dir}/s-${l} is as loud as the other clips`).toBe(PEAK);
      expect(copy.every((x, i) => Math.abs(x - from[i] * gain) <= 1), `${dir}/s-${l} is the same recording`).toBe(true);
    }
  }
});

test("five praise lines; every clip has words; copy is never punitive", async ({ page }) => {
  expect(C.PRAISE.length).toBe(5);
  const lines = await page.evaluate((names) => names.map((n) => [n, clipText(n)]), allClips());
  for (const [n, t] of lines) {
    expect(t, n).toBeTruthy();
    expect(t, n).not.toMatch(/\bwrong\b|\bno\b|\bbad\b|\bfail/i);
  }
});

test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("letter-friends", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("generated rounds: one clear answer, fair choices, for every game, level, size and order", async ({ page }) => {
  const { problems, asked } = await page.evaluate(() => {
    const out = new Set(), asked = new Set();
    for (const lv of ["easy", "medium", "hard"]) for (const m of ["find", "match", "trace", "sound", ...(lv === "hard" ? HARD_ONLY : []), "all"]) for (const o of ["mixed", "abc"]) for (const size of [4, 8, 12]) {
      for (let r = 0; r < 25; r++) {
        mode = m; level = lv; order = o;
        const at = `${lv}/${m}/${o}/${size}`, d = makeDeck(size);
        if (d.length !== size) out.add(`${at}: ${d.length} questions`);
        if (new Set(d.map((q) => q.l)).size !== Math.min(size, m === "all" ? size : LETTERS.filter((l) => fits(m, l)).length)) out.add(`${at}: a letter twice`);
        if (m === "all" && !(lv === "hard" && o === "abc")) for (const t of LEVELS[lv].mix) if (d.filter((q) => q.type === t).length !== size / 4) out.add(`${at}: not even`);
        for (const q of d) {
          [...promptClips(q), ...answerClips(q)].forEach((c) => asked.add(c));
          if (m !== "all" && q.type !== m) out.add(`${at}: got ${q.type}`);
          if (q.type === "trace") { if (q.upper !== (lv === "easy")) out.add(`${at}: trace case`); continue; }
          const want = ["sound", "post", "odd", "last"].includes(q.type) || lv === "easy" ? 3 : 4;
          if (q.choices.length !== want || new Set(q.choices).size !== want) out.add(`${at}: choices ${q.choices}`);
          if (q.type === "sound") {
            const ws = q.choices.map(wordOf);
            if (ws.filter((w) => w.l === q.l).length !== 1 || ws[q.answer].l !== q.l) out.add(`${at}: answer ${q.l} ${q.choices}`);
            if (ws.some((w) => w.l !== q.l && w.not.includes(q.l))) out.add(`${at}: ${q.l} with ${q.choices}`);
            if (ws.filter((w) => VOWELS.includes(w.l)).length > 1) out.add(`${at}: two vowels ${q.choices}`);
          } else if (q.type === "post") {
            const w = wordOf(q.word);
            if (w.l !== q.l || q.choices[q.answer] !== q.l) out.add(`${at}: post ${q.word} ${q.choices}`);
            if (q.choices.some((c) => !SOUNDS[c] || w.not.includes(c))) out.add(`${at}: ${q.word} with ${q.choices}`);
            for (const a of q.choices) for (const b of q.choices) if (a < b && clash([VOWELS, ...NEAR_SOUNDS], a, b)) out.add(`${at}: close boxes ${q.choices}`);
          } else if (q.type === "odd") {
            const ls = q.choices.map((k) => wordOf(k).l), odd = ls[q.answer];
            if (ls.filter((l) => l === q.l).length !== 2 || odd === q.l || clash([VOWELS, ...NEAR_SOUNDS], odd, q.l)) out.add(`${at}: odd ${q.choices}`);
          } else if (q.type === "last") {
            const ends = q.choices.map(endOf);
            if (ends[q.answer] !== q.l || new Set(ends).size !== 3) out.add(`${at}: last ${q.choices}`);
            q.choices.forEach((k, i) => { if (i !== q.answer && (k[0] === q.l || clash(NEAR_SOUNDS, ends[i], q.l))) out.add(`${at}: last ${q.l} ${q.choices}`); });
          } else {
            if (q.choices[q.answer] !== q.l) out.add(`${at}: answer`);
            if (q.type === "find" && q.upper !== (lv === "easy")) out.add(`${at}: find case`);
            const look = q.upper ? LOOK_BIG : LOOK_LITTLE;
            if (lv === "easy") {
              for (const a of q.choices) for (const b of q.choices) if (a < b && (clash(look, a, b) || clash(SOUND_ALIKE, a, b))) out.add(`${at}: ${a} and ${b} are alike`);
            } else if (clash(look, "b", q.l) && !q.choices.some((c) => c !== q.l && clash(look, c, q.l))) out.add(`${at}: no look-alike for ${q.l}`);
          }
        }
      }
    }
    return { problems: [...out].slice(0, 20), asked: [...asked] };
  });
  expect(problems).toEqual([]);
  const known = new Set(allClips());
  expect(asked.filter((c) => !known.has(c))).toEqual([]);
});

test("A to Z with Mix leaves no letter out: x swaps games with a neighbour", async ({ page }) => {
  const got = await page.evaluate(() => {
    order = "abc"; mode = "all"; abcAt = 0;
    return Array.from({ length: 13 }, () => makeDeck(4)).flat();
  });
  expect(got.map((q) => q.l).join("")).toBe("abcdefghijklmnopqrstuvwxyz".repeat(2));
  for (const q of got) if (q.type === "sound") expect("ckqxi").not.toContain(q.l);
});

test("A to Z: letters come in order, and the next round goes on from there", async ({ page }) => {
  const got = await page.evaluate(() => {
    order = "abc"; mode = "find"; abcAt = 0;
    const a = makeDeck(12), b = makeDeck(12), c = makeDeck(4);
    mode = "sound"; abcAt = 0;
    return [a, b, c, makeDeck(8)].map((d) => d.map((q) => q.l).join(""));
  });
  expect(got).toEqual(["abcdefghijkl", "mnopqrstuvwx", "yzab", "abdefghj"]);
});

test("answer lines read well", async ({ page }) => {
  const lines = await page.evaluate(() => [
    answerText({ type: "find", l: "m" }), answerText({ type: "match", l: "z" }),
    answerText({ type: "sound", l: "y", choices: ["sun", "yoyo", "pig"], answer: 1 }),
    answerText({ type: "post", l: "g", word: "goat", choices: ["g", "s", "m"], answer: 0 }),
    answerText({ type: "last", l: "m", choices: ["cat", "drum", "leaf"], answer: 1 }),
    answerText({ type: "odd", l: "f", choices: ["fish", "moon", "fox"], answer: 1 }),
  ]);
  expect(lines).toEqual(["This is M!", "This is Z! They match!", "Yo-yo starts with Y!", "Goat starts with G!", "Drum ends with M!",
    "Moon starts with M! Fish and fox start with F."]);
});
