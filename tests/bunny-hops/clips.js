// Every clip name Bunny Hops can play, derived from its content tables. Shared by
// tests/bunny-hops/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/bunny-hops/index.html that allClips() reads. */
const TABLES = ["DIRS", "PRAISE", "PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set(Object.keys(C.PHRASES));
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const d of Object.keys(C.DIRS)) names.add(`dir-${d}`);
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page (tools/voices). */
const SAMPLES = [
  ["hop-there", "tap-arrows"],
  ["go", "dir-right", "dir-right", "dir-up", "p-2", "yum"],
  ["go", "dir-left", "bump", "try-again"],
  ["fix-it"],
  ["which-way"],
  ["here-it-is", "dir-up", "dir-left", "yum"],
  ["next", "dir-down"],
  ["berry-first", "tap-arrows"],
  ["hop-there", "do-2", "tap-arrows"],
  ["do-3", "fix-it"],
  ["try-again", "bumped"],
  ["try-again", "get-berry"],
  ["all-right"],
];

module.exports = { TABLES, allClips, SAMPLES };
