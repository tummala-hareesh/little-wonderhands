// Every clip name Measure Mates can play, derived from its content tables. Shared by
// tests/measure-mates/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/measure-mates/index.html that allClips() reads. */
const TABLES = ["COMPARE", "WEIGHTS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const c of C.COMPARE) for (const part of ["q", "a", "why"]) names.add(`${part}-${c.k}`);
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
  ["all-right", "great"],
];

module.exports = { TABLES, allClips, SAMPLES };
