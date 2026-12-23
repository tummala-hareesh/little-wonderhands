// Every clip name Test It Lab can play, derived from its content tables. Shared by
// tests/test-it-lab/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/test-it-lab/index.html that allClips() reads. */
const TABLES = ["THINGS", "LANES", "RACES", "SOAKERS", "BRIDGES", "WANTS", "ODDS", "FACTS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const t of C.THINGS) names.add(`i-${t.k}`);
  for (const k of Object.keys(C.LANES)) names.add(`r-${k}`);
  for (const m of C.SOAKERS) names.add(`m-${m.k}`);
  for (const b of C.BRIDGES) names.add(`b-${b.k}`);
  for (const k of [...Object.keys(C.FACTS), ...C.RACES.map((r) => r.k)]) names.add(`fact-${k}`);
  for (const k of Object.keys(C.WANTS)) names.add(`want-${k}`);
  for (const k of Object.keys(C.ODDS)) names.add(`c-${k}`);
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page (tools/voices). */
const SAMPLES = [
  ["i-apple", "your-guess", "o-float", "o-sink"], ["you-guessed", "o-float", "lets-test"], ["happened", "did-float", "did-sink"],
  ["p-0", "fact-float", "matched"], ["p-1", "fact-sink", "surprise"],
  ["will-farther", "r-steep", "r-gentle"], ["you-guessed", "r-steep", "lets-test"], ["here-it-is", "r-steep", "fact-steep"],
  ["want-ramps", "what-else", "c-car", "c-push", "c-floor"], ["try-again", "same-both"], ["p-2", "fair-now", "fact-steep"], ["fair-now", "m-sponge", "fact-soak"],
  ["will-soak", "m-foil", "m-sponge"], ["will-hold", "b-flat", "b-fold", "b-tube"], ["stronger", "b-fold", "b-tube"], ["p-2", "fact-bridge"],
];

module.exports = { TABLES, allClips, SAMPLES };
