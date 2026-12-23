// Every clip name Healthy Heroes can play, derived from its content tables. Shared by
// tests/healthy-heroes/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/healthy-heroes/index.html that allClips() reads. */
const TABLES = ["ROUTINES", "STEPS", "SCRUB", "PARTS", "FOODS", "GEAR", "PLAYS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  return [
    ...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES),
    ...C.PRAISE.map((_, i) => `p-${i}`), ...C.SCRUB.map((_, i) => `scrub-${i}`),
    ...C.ROUTINES.flatMap((r) => [`r-${r.k}`, `d-${r.k}`]), ...Object.keys(C.STEPS).map((s) => `s-${s}`),
    ...C.PARTS.map((p) => `g-${p.k}`), ...C.FOODS.filter((f) => f.part !== "water").map((f) => `f-${f.k}`),
    ...C.PLAYS.map((p) => `a-${p.k}`), ...C.GEAR.flatMap((g) => [`w-${g.k}`, `y-${g.k}`]),
  ];
}

/** Sentences the game builds from clips, for the listen-through page (tools/voices). */
const SAMPLES = [
  ["r-hands", "missing"], ["try-again", "did-that", "s-soap", "s-rinse"], ["r-teeth", "mixed"], ["p-0", "in-order"], ["r-day", "first"], ["p-3", "d-day"],
  ["r-hands", "first"], ["s-soap", "next"], ["s-dry", "later"], ["p-0", "d-hands"],
  ["scrub-0", "scrub-1", "scrub-2", "scrub-3"],
  ["plate"], ["f-lentils", "g-protein"], ["f-roti", "g-grain"], ["p-2", "plate-done"],
  ["a-sled", "need"], ["p-1", "y-ski"], ["here-it-is", "y-seat"],
];

module.exports = { TABLES, allClips, SAMPLES };
