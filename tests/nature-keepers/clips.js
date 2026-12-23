// Every clip name Nature Keepers can play, derived from its content tables. Shared by
// tests/nature-keepers/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/nature-keepers/index.html that allClips() reads. */
const TABLES = ["ITEMS", "WHY", "EVENTS", "PLACES", "NATURE", "SHARES", "LIVES", "NEEDS", "NEED_CARDS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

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
  for (const l of C.LIVES) { names.add(`grow-${l.k}`); l.steps.forEach((_, i) => names.add(`st-${l.k}${i}`)); }
  for (const n of C.NEEDS) { names.add(`ask-${n.k}`); names.add(`grew-${n.k}`); }
  for (const k of Object.keys(C.NEED_CARDS)) names.add(`n-${k}`);
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page (tools/voices). */
const SAMPLES = [
  ["alive-ask", "i-frog"], ["living", "why-animal", "i-rock"], ["not-living", "why-thing"], ["try-again", "why-teddy"],
  ["living", "why-seed", "p-0", "sorted"],
  ["ev-litter", "ew-litter", "what-helps", "fix-litter", "fix-reeds"], ["p-1", "done-dry"],
  ["grow-frog", "life-first"], ["st-frog0", "life-next"], ["st-maple0", "st-maple1", "st-maple2", "st-maple3", "life-again"], ["ask-sun", "need-ask", "n-water", "n-sun", "n-socks"], ["p-0", "grew-sun"],
  ["me-beaver", "where-live", "pl-pond", "pl-shore", "pl-tundra"], ["here-it-is", "pl-tundra", "fact-tundra"],
  ["pl-forest", "pl-park", "both-ask", "t-tree", "t-crab", "t-swing"], ["p-2", "both-geese"],
];

module.exports = { TABLES, allClips, SAMPLES };
