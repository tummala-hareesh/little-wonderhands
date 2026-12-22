// Every clip name Nature Keepers can play, derived from its content tables. Shared by
// tests/nature-keepers/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/nature-keepers/index.html that allClips() reads. */
const TABLES = ["ITEMS", "WHY", "EVENTS", "PLACES", "NATURE", "SHARES", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const t of C.ITEMS) names.add(`i-${t.k}`);
  for (const k of Object.keys(C.WHY)) names.add(`why-${k}`);
  for (const e of C.EVENTS) for (const p of ["ev", "ew", "fix", "done"]) names.add(`${p}-${e.k}`);
  for (const p of C.PLACES) { names.add(`pl-${p.k}`); names.add(`fact-${p.k}`); }
  for (const n of C.NATURE) { if (n.ask) names.add(`me-${n.k}`); if (n.thing) names.add(`t-${n.k}`); }
  for (const s of C.SHARES) names.add(`both-${s.k}`);
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page (tools/voices). */
const SAMPLES = [
  ["alive-ask", "i-frog"], ["living", "why-animal", "i-rock"], ["not-living", "why-thing"], ["try-again", "why-teddy"],
  ["living", "why-seed", "p-0", "sorted"],
  ["ev-litter", "ew-litter", "what-helps", "fix-litter", "fix-reeds"], ["p-1", "done-dry"],
  ["me-beaver", "where-live", "pl-pond", "pl-shore", "pl-tundra"], ["here-it-is", "pl-tundra", "fact-tundra"],
  ["pl-forest", "pl-park", "both-ask", "t-tree", "t-crab", "t-swing"], ["p-2", "both-geese"],
];

module.exports = { TABLES, allClips, SAMPLES };
