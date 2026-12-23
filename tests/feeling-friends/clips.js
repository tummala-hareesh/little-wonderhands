// Every clip name Feeling Friends can play, derived from its content tables. Shared by
// tests/feeling-friends/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/feeling-friends/index.html that allClips() reads. */
const TABLES = ["FEELINGS", "PAIRS", "SCENES", "ACTS", "MOMENTS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const f of C.FEELINGS) for (const part of ["f", "a", "t"]) names.add(`${part}-${f.k}`);
  for (const s of C.SCENES) names.add(`s-${s.k}`);
  for (const p of C.PAIRS) { names.add(`x-${p.k}`); if (p.who.length === 2) for (const w of p.who) names.add(`how-${w}`); }
  for (const m of C.MOMENTS) names.add(`m-${m.k}`);
  for (const a of C.ACTS) names.add(`act-${a.k}`);
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page. */
const SAMPLES = [
  ["x-rain", "how-beaver", "f-happy", "how-raccoon"], ["x-school", "two-things"], ["f-happy", "one-more"], ["a-happy", "a-scared", "two-ok"],
  ["s-tower", "f-happy", "f-sad", "f-proud"],
  ["p-1", "a-sad"],
  ["s-slide", "f-scared", "f-mad", "f-calm"],
  ["here-it-is", "a-scared", "both-ok"],
  ["m-swing", "act-turn", "act-grab", "act-swap"],
  ["p-3", "act-turn", "also", "act-swap"],
  ["try-again", "m-swing"],
  ["all-right", "safe"],
  ["calm-hi", "calm-breathe", "calm-squeeze", "calm-count"],
  ["in", "out"],
  ["hands", "let-go", "shoulders", "let-go"],
  ["n-1", "n-2", "n-3", "n-4", "n-5", "calm-end"],
  ["t-scared", "safe"],
];

module.exports = { TABLES, allClips, SAMPLES };
