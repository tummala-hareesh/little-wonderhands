// Every clip name Pattern Parade can play, derived from its content tables. Shared by
// tests/pattern-parade/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list). The clap/stomp/drum sounds themselves are made in the browser
// (sfx-*, Web Audio), not clips; their names ("clap") are clips.

/** Globals of apps/pattern-parade/index.html that allClips() reads. */
const TABLES = ["COLOURS", "SHAPES", "SOUNDS", "PRAISE", "PHRASES", "NUMBERS"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set(Object.keys(C.PHRASES));
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const t of [C.COLOURS, C.SHAPES, C.SOUNDS]) for (const it of t) names.add(`item-${it.k}`);
  C.NUMBERS.forEach((_, i) => names.add(`n-${i + 1}`));
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page (tools/voices). */
const SAMPLES = [
  ["item-red", "item-blue", "item-red", "item-blue", "item-red", "what-next"],
  ["item-circle", "item-circle", "item-star", "item-circle", "item-star", "whats-missing"],
  ["try-again"],
  ["here-it-is", "item-triangle"],
  ["here-it-is", "item-clap"],
  ["make-sounds", "item-yellow", "item-green"],
  ["p-2", "item-square", "item-heart", "item-square", "item-heart"],
  ["p-0", "same-pattern"],
  ["item-red", "item-red", "item-blue", "find-part"],
  ["p-1", "this-part", "item-red", "item-blue", "item-red", "item-blue", "fits"],
  ["item-circle", "item-star", "make-same", "try-again", "item-star", "new-one"],
  ["mixed-up"], ["one-less"],
  ["n-1", "n-2", "n-3", "what-next", "p-0", "n-1", "n-2", "n-3", "n-4", "one-more"],
];

module.exports = { TABLES, allClips, SAMPLES };
