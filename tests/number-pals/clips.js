// Every clip name Number Pals can play, derived from its content tables. Shared by
// tests/number-pals/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/number-pals/index.html that allClips() reads. */
const TABLES = ["NUMBERS", "THINGS", "FRIENDS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const x of C.NUMBERS) names.add(`n-${x.n}`);
  for (const t of C.THINGS) { names.add(`thing-${t.k}-one`); names.add(`thing-${t.k}-many`); }
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page (tools/voices). */
const SAMPLES = [
  ["how-many", "thing-apple-many"],
  ["show-me", "n-3", "thing-car-many", "put-in"],
  ["show-me", "n-1", "thing-fish-one", "put-in"],
  ["count-again", "n-1", "n-2", "n-3"],
  ["p-1", "n-1", "n-2", "thing-star-many"],
  ["n-3", "thing-bug-many", "and-one-more", "how-many-now"],
  ["n-5", "thing-fish-many", "take-one-away", "how-many-now"],
  ["share", "n-6", "thing-cookie-many", "with-2"],
  ["p-0", "n-3", "thing-cookie-many", "each"],
  ["make-fair"],
  ["n-4", "thing-car-many", "and-two-more", "how-many-now"],
  ["n-9", "thing-star-many", "take-three-away", "how-many-now"],
  ["quick-look"], ["how-many-see"], ["look-again"],
  ["n-6", "thing-bug-many", "how-many-more", "n-10"],
  ["p-0", "n-6", "and", "n-4", "make", "n-10"],
  ["how-many", "thing-cookie-many", "make-guess"],
  ["guess-count", "n-1", "n-2", "n-3", "thing-cookie-many", "guess-close"],
  ["count-back", "n-5", "what-next"],
  ["n-1", "blast-off", "p-0", "back-smaller"],
  ["n-10", "n-11", "n-12", "n-13", "n-14", "n-15", "n-16", "n-17", "n-18", "n-19", "n-20"],
  ["which-missing"], ["wagon-mixed"], ["altogether"],
  ["p-0", "n-11", "n-12", "n-13", "n-14", "n-15", "all-aboard"],
  ["p-1", "n-4", "and", "n-3", "make", "n-7"],
  ["great"],
];

module.exports = { TABLES, allClips, SAMPLES };
