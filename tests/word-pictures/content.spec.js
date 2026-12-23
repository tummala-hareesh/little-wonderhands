// Content-table integrity for Word Pictures: words, phonics groups and audio clips.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { allClips } = require("./clips");

let C; // content tables read from the page

test.beforeEach(async ({ page }) => {
  await openApp(page, "word-pictures");
  C = await page.evaluate(() => ({ WORDS, PHONICS, IPA_TEXT, PRAISE, SWAPS, LEVELS }));
});

test("words are unique uppercase A–Z, 2–6 letters, each with an emoji", () => {
  const ws = C.WORDS.map((x) => x.w);
  expect(new Set(ws).size).toBe(ws.length);
  for (const { w, e } of C.WORDS) {
    expect(w, w).toMatch(/^[A-Z]{2,6}$/);
    expect(e, w).toBeTruthy();
  }
});

test("every level has enough words for the longest round, and every length it names", () => {
  for (const [l, { len }] of Object.entries(C.LEVELS)) {
    const pool = C.WORDS.filter((x) => len.includes(x.w.length));
    expect(pool.length, l).toBeGreaterThanOrEqual(10);
    for (const n of len) expect(pool.some((x) => x.w.length === n), `${l}: length ${n}`).toBe(true);
  }
  expect(Object.values(C.LEVELS).flatMap((l) => l.len).sort()).toEqual([2, 3, 4, 5, 6]);
});

test("a swap changes exactly one letter and one sound; the other letters offered make other words", () => {
  expect(C.SWAPS.length).toBeGreaterThanOrEqual(12);
  const kinds = [];
  for (const { from, to, also } of C.SWAPS) {
    const name = `${from}→${to}`;
    const a = C.WORDS.find((x) => x.w === from), b = C.WORDS.find((x) => x.w === to);
    expect(a && b, `${name}: both are pictured words`).toBeTruthy();
    expect(a.e, name).not.toBe(b.e);
    const at = [...to].map((c, i) => (c === from[i] ? -1 : i)).filter((i) => i >= 0);
    expect([from.length, at.length], name).toEqual([to.length, 1]);
    const pa = C.PHONICS[from], pb = C.PHONICS[to];
    expect(pa.length, name).toBe(pb.length);
    expect(pa.filter(([k], i) => k !== pb[i][0]).length, `${name}: one sound`).toBe(1);
    expect(also.length, name).toBe(2);
    expect(new Set([from[at[0]], to[at[0]], ...also.map(([l]) => l)]).size, `${name}: four letters`).toBe(4);
    for (const [, k] of also) expect(Object.keys(C.IPA_TEXT), name).toContain(k);
    kinds.push(at[0] === 0 ? 0 : at[0] === to.length - 1 ? 2 : 3);
  }
  expect(kinds, "first sounds, then last, then middle").toEqual([...kinds].sort());
});

test("every word has phonics and every phonics entry is a word", () => {
  const ws = C.WORDS.map((x) => x.w).sort();
  expect(Object.keys(C.PHONICS).sort()).toEqual(ws);
});

test("phonics letter counts sum to the word length and use known sounds", () => {
  for (const [w, groups] of Object.entries(C.PHONICS)) {
    const total = groups.reduce((s, [, n]) => s + n, 0);
    expect(total, `${w} letter counts`).toBe(w.length);
    for (const [k, n] of groups) {
      expect(n, `${w} group ${k}`).toBeGreaterThan(0);
      if (k !== "silent") expect(Object.keys(C.IPA_TEXT), `${w}: unknown sound "${k}"`).toContain(k);
    }
  }
});

test("every clip the game can play exists in both voices", () => {
  expect(missingClips("word-pictures", allClips(C))).toEqual([]);
});

test("scramble never returns the word unchanged when another order exists", async ({ page }) => {
  const bad = await page.evaluate(() => {
    const out = [];
    for (const { w } of WORDS) {
      if (new Set(w).size === 1) continue;
      for (let i = 0; i < 50; i++) {
        const s = scramble(w);
        if (s.join("") === w || [...s].sort().join("") !== [...w].sort().join("")) { out.push(`${w}→${s.join("")}`); break; }
      }
    }
    return out;
  });
  expect(bad).toEqual([]);
});
