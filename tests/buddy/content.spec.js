// The buddy's tables: parts, names, choices and their clips.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { ROOT } = require("../helpers");
const { load } = require("./load");

test.skip(({ isMobile }) => isMobile, "file checks don't depend on the device; run once");
const { Buddy, CATALOGUE, box, store } = load();

test("every line the buddy can say is recorded in both voices, and no old clip is left behind", () => {
  const want = Object.keys(box.BUDDY_CLIPS).sort();
  for (const n of want) expect(box.BUDDY_CLIPS[n].trim(), n).toBeTruthy();
  for (const dir of ["audio", "audio-m"]) {
    const have = fs.readdirSync(path.join(ROOT, "hub", dir)).filter((f) => f.startsWith("buddy-")).map((f) => f.replace(".wav", "")).sort();
    expect(have, dir).toEqual(want);
  }
});

test("recorded names fit the 12-letter limit; typed ones are cut to it", () => {
  expect(box.BUDDY_NAMES.length).toBe(12);
  for (const n of box.BUDDY_NAMES) expect(Buddy.cleanName(n.say)).toBe(n.say);
  expect(Buddy.cleanName("  Sir \n Wobbles the Third ")).toBe("Sir Wobbles");
  expect(Buddy.cleanName("🐸".repeat(20))).toBe("🐸".repeat(12));
  expect(Buddy.cleanName(null)).toBe("");
});

test("every part draws, each differently, and unknown parts fall back to the starter", () => {
  const seen = new Set();
  const parts = { body: box.BUDDY_BODIES, colour: box.BUDDY_COLOURS, eyes: box.BUDDY_EYES, extra: box.BUDDY_EXTRAS, mood: box.BUDDY_MOODS };
  let n = 0;
  for (const [k, list] of Object.entries(parts)) for (const x of list) { seen.add(k + Buddy.svg({ [k]: x.id }, 48)); n++; }
  expect(seen.size).toBe(n);
  expect(Buddy.svg({ body: "nope", colour: "__proto__" }, 48)).toBe(Buddy.svg(null, 48));
  expect(Buddy.svg(null, 48)).not.toMatch(/undefined|NaN/);
});

test("get() gives the starter until a buddy is made, and reads only known values", () => {
  expect(Buddy.get()).toMatchObject({ made: false, body: "robot", name: "" });
  store["ll.buddy"] = JSON.stringify({ name: "x".repeat(40), body: "cat", mood: 5, childName: "no" });
  expect(Buddy.get()).toEqual({ made: true, name: "x".repeat(12), body: "cat", colour: "blue", eyes: "round", extra: "none", mood: "gentle" });
  store["ll.buddy"] = "{";
  expect(Buddy.get().made).toBe(false);
});

test("every game in the playroom belongs to at least one picture choice", () => {
  const all = new Set(box.BUDDY_FEELINGS.flatMap((f) => Buddy.suggest(f.id).map((g) => g.id)));
  expect(CATALOGUE.map((g) => g.id).filter((id) => !all.has(id))).toEqual([]);
});
