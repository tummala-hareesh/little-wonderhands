// Every clip name Paper Pals can play, derived from its content tables. Shared by tests/paper-pals/content.spec.js and
// tools/voices/manifest.js (so the voice generator and the tests always agree on the list).

/** Globals of apps/paper-pals/index.html that allClips() reads. */
const TABLES = ["MODELS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const m of C.MODELS) {
    names.add(`m-${m.k}`);
    names.add(`made-${m.k}`);
    if (m.note) names.add(`note-${m.k}`);
    m.steps.forEach((_, i) => names.add(`s-${m.k}-${i}`));
  }
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page (tools/voices). */
const SAMPLES = [
  ["pick", "m-dog", "m-cat", "m-tulip", "m-cone"], ["start-diamond", "s-dog-0", "tap-dot"], ["s-dog-1", "other", "now-you"],
  ["what-after", "p-0", "like-this"], ["what-before", "try-again", "here-it-is", "like-this"], ["p-4", "made-cone"], ["made-plane", "note-plane", "draw"],
];

module.exports = { TABLES, allClips, SAMPLES };
