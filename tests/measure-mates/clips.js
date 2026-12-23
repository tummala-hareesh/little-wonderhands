// Every clip name Measure Mates can play, derived from its content tables. Shared by
// tests/measure-mates/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/measure-mates/index.html that allClips() reads. */
const TABLES = ["COMPARE", "MAX_TILES", "WEIGHTS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const c of C.COMPARE) for (const part of ["q", "a", "why", ...(c.tiles ? ["tiles"] : [])]) names.add(`${part}-${c.k}`);
  for (let n = 1; n <= C.MAX_TILES; n++) names.add(`n-${n}`);
  for (const w of C.WEIGHTS) names.add(`t-${w.k}`);
  return [...names];
}

/** Sentences the game builds from clips (promptClips / answerClips), for the listen-through page. */
const SAMPLES = [
  ["q-longer"],
  ["p-0", "a-longer", "why-longer"],
  ["try-again", "q-shorter"],
  ["here-it-is", "a-shorter", "why-shorter"],
  ["q-heavier"],
  ["p-1", "t-elephant", "a-heavier", "why-heavier"],
  ["p-2", "t-feather", "a-lighter", "why-lighter"],
  ["q-more"],
  ["p-3", "a-more", "why-more"],
  ["here-it-is", "a-less", "why-less"],
  ["q-covermore"],
  ["p-0", "a-covermore", "why-covermore"],
  ["p-4", "a-coverless", "count-tiles", "n-1", "n-2", "n-3", "n-4", "n-5", "tiles-coverless"],
  ["n-3", "how-many-blocks"],
  ["p-1", "n-1", "n-2", "n-3", "n-4", "n-4", "blocks-long"],
  ["try-again", "count-blocks", "n-1", "n-2", "n-3", "how-many-blocks"],
  ["use-string", "string-over", "q-longer"],
  ["all-right", "great"],
];

module.exports = { TABLES, allClips, SAMPLES };
