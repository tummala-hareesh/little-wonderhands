// Every clip name Sorting Bears can play, derived from its content tables. Shared by
// tests/sorting-bears/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/sorting-bears/index.html that allClips() reads. */
const TABLES = ["NUMBERS", "ITEMS", "BINS", "CHANCES", "EVENTS", "TRAITS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const x of C.NUMBERS) names.add(`n-${x.n}`);
  for (const t of C.ITEMS) { names.add(`i-${t.k}-one`); names.add(`i-${t.k}-many`); names.add(`more-${t.k}`); }
  for (const k of Object.keys(C.TRAITS)) { names.add(`is-${k}`); names.add(`not-${k}`); }
  for (const by of Object.keys(C.BINS)) for (const b of C.BINS[by]) names.add(`b-${b.k}`);
  for (const c of C.CHANCES) names.add(`c-${c.k}`);
  for (const e of C.EVENTS) { names.add(`ev-${e.k}`); names.add(`why-${e.k}`); }
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page (tools/voices). */
const SAMPLES = [
  ["sort-color", "i-apple-one", "where-go"],
  ["sort-kind", "i-frog-one", "where-go"],
  ["b-red", "i-banana-one"],
  ["try-again", "i-car-one"],
  ["make-graph", "i-fish-one", "where-go"],
  ["p-0", "graph-done", "n-3", "i-apple-many", "n-1", "i-fish-one"],
  ["two-hoops", "b-red", "b-food", "i-ladybug-one", "where-go"],
  ["try-again", "i-ladybug-one", "is-red", "not-food"],
  ["more-apple"], ["p-1", "n-2", "more", "i-apple-many"], ["sorted", "sort-again", "sort-kind"],
  ["which-more"], ["which-fewest"],
  ["ev-fish", "will-it", "c-will", "c-might", "c-wont"],
  ["p-1", "c-might", "why-six"],
  ["here-it-is", "n-4", "i-chick-many"],
];

module.exports = { TABLES, allClips, SAMPLES };
